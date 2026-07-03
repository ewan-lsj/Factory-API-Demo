import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  auditDeniedAccess,
  auditOrFail,
  AuditWriteError,
} from "../lib/audit.js";
import {
  getMaxLatencyRankForTier,
  responseCache,
} from "../lib/cache.js";
import {
  fetchInstrumentPrice,
  loadEntitlements,
  loadInstrumentByTicker,
  loadSubscriber,
} from "../lib/data-access.js";
import { checkEntitlements } from "../lib/entitlements.js";
import type {
  EntitlementErrorResponse,
  PriceLatency,
  PriceResponse,
} from "../types.js";

const VALID_LATENCIES: PriceLatency[] = ["real_time", "delayed", "eod"];

interface PriceParams {
  ticker: string;
}

interface PriceQuery {
  latency?: string;
  redistribute?: string;
}

function parseLatency(value: string | undefined): PriceLatency | null {
  if (!value) {
    return "real_time";
  }
  if (VALID_LATENCIES.includes(value as PriceLatency)) {
    return value as PriceLatency;
  }
  return null;
}

function parseRedistribute(value: string | undefined): boolean {
  return value === "true" || value === "1";
}

export async function pricingRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Params: PriceParams; Querystring: PriceQuery }>(
    "/api/v1/pricing/instruments/:ticker/prices",
    async (request, reply) => {
      const subscriberId = request.headers["x-subscriber-id"];
      if (!subscriberId || typeof subscriberId !== "string") {
        return reply.status(401).send({
          error: "UNAUTHORIZED",
          message: "Missing or invalid x-subscriber-id header.",
        });
      }

      const { ticker } = request.params;
      const requestedLatency = parseLatency(request.query.latency);
      if (!requestedLatency) {
        return reply.status(400).send({
          error: "INVALID_LATENCY",
          message: `latency must be one of: ${VALID_LATENCIES.join(", ")}`,
        });
      }

      const redistribute = parseRedistribute(request.query.redistribute);
      const endpoint = `/api/v1/pricing/instruments/${ticker}/prices`;

      const subscriber = await loadSubscriber(subscriberId);
      if (!subscriber) {
        return reply.status(404).send({
          error: "SUBSCRIBER_NOT_FOUND",
          message: `Subscriber '${subscriberId}' not found.`,
        });
      }

      const cacheKey = responseCache.buildKey({
        subscriberId,
        subscriberTier: subscriber.tier,
        ticker,
        requestedLatency,
        redistribute,
      });

      const maxRank = getMaxLatencyRankForTier(subscriber.tier);
      const cached = responseCache.get<
        PriceResponse | EntitlementErrorResponse
      >(cacheKey, subscriber.tier, maxRank);

      if (cached) {
        if ("error" in cached) {
          return reply.status(403).send(cached);
        }
        return reply.send(cached);
      }

      const instrument = await loadInstrumentByTicker(ticker);
      if (!instrument) {
        return reply.status(404).send({
          error: "INSTRUMENT_NOT_FOUND",
          message: `Instrument '${ticker}' not found.`,
        });
      }

      const entitlements = await loadEntitlements(subscriber.tier);
      if (!entitlements) {
        return reply.status(500).send({
          error: "ENTITLEMENTS_NOT_FOUND",
          message: `No entitlements configured for tier '${subscriber.tier}'.`,
        });
      }

      const entitlementResult = checkEntitlements(
        subscriber,
        instrument,
        entitlements,
        requestedLatency,
        redistribute,
      );

      if (!entitlementResult.allowed) {
        const errorResponse: EntitlementErrorResponse = {
          error: entitlementResult.error!.code,
          message: entitlementResult.error!.message,
        };

        await auditDeniedAccess({
          subscriberId,
          endpoint,
          instrumentId: instrument.id,
          licensedUse: false,
        });

        responseCache.set(
          cacheKey,
          errorResponse,
          requestedLatency,
          subscriber.tier,
          true,
        );

        return reply.status(403).send(errorResponse);
      }

      const effectiveLatency = entitlementResult.effectiveLatency!;

      // Never return real_time data to subscribers not entitled to it.
      if (
        effectiveLatency === "real_time" &&
        !entitlements.latency_scope.includes("real_time")
      ) {
        const errorResponse: EntitlementErrorResponse = {
          error: "ENTITLEMENT_LATENCY_DENIED",
          message: "Real-time price data is not entitled for this subscriber.",
        };

        await auditDeniedAccess({
          subscriberId,
          endpoint,
          instrumentId: instrument.id,
          licensedUse: false,
        });

        return reply.status(403).send(errorResponse);
      }

      const priceRow = await fetchInstrumentPrice(ticker, effectiveLatency);
      if (!priceRow) {
        return reply.status(404).send({
          error: "PRICE_NOT_FOUND",
          message: `No ${effectiveLatency} price found for instrument '${ticker}'.`,
        });
      }

      // Fail closed: audit must succeed before returning licensed data.
      try {
        await auditOrFail({
          subscriberId,
          endpoint,
          instrumentId: instrument.id,
          licensedUse: true,
        });
      } catch (err) {
        if (err instanceof AuditWriteError) {
          return reply.status(503).send({
            error: "AUDIT_WRITE_FAILED",
            message: "Unable to record usage audit log. Pricing data withheld.",
          });
        }
        throw err;
      }

      const response: PriceResponse = {
        ticker: priceRow.ticker,
        instrument_id: priceRow.instrument_id,
        price: Number(priceRow.price),
        currency: priceRow.currency,
        price_type: priceRow.price_type,
        as_of_timestamp: priceRow.as_of_timestamp,
        requested_latency: requestedLatency,
        effective_latency: effectiveLatency,
        downgraded: entitlementResult.downgraded ?? false,
        ...(entitlementResult.downgradeMessage
          ? { downgrade_message: entitlementResult.downgradeMessage }
          : {}),
      };

      responseCache.set(
        cacheKey,
        response,
        effectiveLatency,
        subscriber.tier,
      );

      return reply.send(response);
    },
  );
}
