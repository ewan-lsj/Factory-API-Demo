import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { AuditWriteError, writeAuditOrFailClosed } from "../audit/index.js";
import { ResponseCache } from "../cache/index.js";
import type { AppConfig } from "../config.js";
import { runTemplate, type TemplateRunner } from "../db/templates.js";
import { evaluateEntitlements } from "../entitlements/index.js";
import type {
  EntitlementErrorBody,
  Entitlements,
  Instrument,
  Latency,
  PriceRow,
  PricingResponse,
  Subscriber,
} from "../types.js";

const VALID_LATENCIES: Latency[] = ["real_time", "delayed", "eod"];

function parseLatency(value: string | undefined): Latency | null {
  if (!value) {
    return "real_time";
  }
  return VALID_LATENCIES.includes(value as Latency) ? (value as Latency) : null;
}

function parseBoolean(value: string | undefined): boolean {
  return value === "true" || value === "1";
}

export interface PricingRouteDeps {
  pool: Pool;
  config: AppConfig;
  cache: ResponseCache;
  runQuery?: TemplateRunner;
}

export async function registerPricingRoutes(
  app: FastifyInstance,
  deps: PricingRouteDeps
): Promise<void> {
  app.get<{
    Params: { ticker: string };
    Querystring: { latency?: string; redistribution?: string };
    Headers: { "x-subscriber-id"?: string };
  }>("/api/v1/pricing/instruments/:ticker/prices", async (request, reply) => {
    const subscriberId = request.headers["x-subscriber-id"];
    if (!subscriberId) {
      return reply.status(401).send({
        error: "SUBSCRIBER_ID_REQUIRED",
        message: "X-Subscriber-Id header is required.",
      });
    }

    const requestedLatency = parseLatency(request.query.latency);
    if (!requestedLatency) {
      return reply.status(400).send({
        error: "INVALID_LATENCY",
        message: "latency must be one of: real_time, delayed, eod",
      });
    }

    const redistributionRequested = parseBoolean(request.query.redistribution);
    const endpoint = `/api/v1/pricing/instruments/${request.params.ticker}/prices`;

    const query = deps.runQuery ?? runTemplate;
    const subscribers = await query<Subscriber>(deps.pool, "get_subscriber", [subscriberId]);
    const subscriber = subscribers[0];
    if (!subscriber) {
      return reply.status(404).send({
        error: "SUBSCRIBER_NOT_FOUND",
        message: "Subscriber not found.",
      });
    }

    const instruments = await query<Instrument>(
      deps.pool,
      "get_instrument_by_ticker",
      [request.params.ticker]
    );
    const instrument = instruments[0];
    if (!instrument) {
      return reply.status(404).send({
        error: "INSTRUMENT_NOT_FOUND",
        message: "Instrument not found.",
      });
    }

    const entitlementRows = await query<Entitlements>(
      deps.pool,
      "get_entitlements_by_tier",
      [subscriber.tier]
    );
    const entitlements = entitlementRows[0];
    if (!entitlements) {
      return reply.status(500).send({
        error: "ENTITLEMENTS_NOT_CONFIGURED",
        message: `No entitlements configured for tier '${subscriber.tier}'.`,
      });
    }

    const cacheParts = {
      subscriberId: subscriber.id,
      tier: subscriber.tier,
      ticker: instrument.ticker,
      redistributionRequested,
      kind: "pricing" as const,
    };

    const entitlementResult = evaluateEntitlements({
      subscriber,
      instrument,
      entitlements,
      requestedLatency,
      redistributionRequested,
    });

    if (!entitlementResult.allowed) {
      const cachedError = deps.cache.getEntitlementError<EntitlementErrorBody>(
        cacheParts,
        subscriber.tier
      );
      if (cachedError) {
        return reply.status(403).send(cachedError);
      }

      try {
        await writeAuditOrFailClosed(
          deps.pool,
          {
            subscriberId: subscriber.id,
            endpoint,
            instrumentId: instrument.id,
            licensedUse: false,
          },
          query
        );
      } catch (error) {
        if (error instanceof AuditWriteError) {
          return reply.status(503).send({
            error: "AUDIT_WRITE_FAILED",
            message: error.message,
          });
        }
        throw error;
      }

      const body: EntitlementErrorBody = {
        error: entitlementResult.errorCode,
        message: entitlementResult.message,
      };
      deps.cache.setEntitlementError(cacheParts, body);
      return reply.status(403).send(body);
    }

    const effectiveLatency = entitlementResult.effectiveLatency;
    const cached = deps.cache.getPricing<PricingResponse>(
      cacheParts,
      effectiveLatency,
      subscriber.tier
    );
    if (cached) {
      return reply.send(cached);
    }

    const prices = await query<PriceRow>(deps.pool, "get_prices_for_instrument", [
      instrument.id,
      effectiveLatency,
    ]);

    try {
      await writeAuditOrFailClosed(
        deps.pool,
        {
          subscriberId: subscriber.id,
          endpoint,
          instrumentId: instrument.id,
          licensedUse: true,
        },
        query
      );
    } catch (error) {
      if (error instanceof AuditWriteError) {
        return reply.status(503).send({
          error: "AUDIT_WRITE_FAILED",
          message: error.message,
        });
      }
      throw error;
    }

    const response: PricingResponse = {
      ticker: instrument.ticker,
      latency: effectiveLatency,
      requested_latency: requestedLatency,
      downgrade: entitlementResult.downgrade,
      prices: prices.map((row) => ({
        price: row.price,
        currency: row.currency,
        price_type: row.price_type,
        as_of_timestamp: row.as_of_timestamp,
      })),
    };

    deps.cache.setPricing(cacheParts, response, effectiveLatency);
    return reply.send(response);
  });
}
