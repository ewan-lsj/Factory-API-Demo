import { checkEntitlements } from "../modules/entitlements.js";
import { pricingCache } from "../modules/cache.js";
import { AuditService, buildPricingEndpoint } from "../modules/audit.js";
import { DataAccessRepository } from "../repositories/data-access.js";
import type {
  ErrorResponse,
  PricingRequest,
  PricingSuccessResponse,
} from "../types.js";

export type PricingOutcome =
  | { status: 200; body: PricingSuccessResponse }
  | { status: 403; body: ErrorResponse }
  | { status: 404; body: ErrorResponse }
  | { status: 500; body: ErrorResponse };

export class PricingService {
  constructor(
    private readonly repo: DataAccessRepository,
    private readonly audit: AuditService,
  ) {}

  async getInstrumentPrice(request: PricingRequest): Promise<PricingOutcome> {
    const subscriber = await this.repo.getSubscriberById(request.subscriberId);
    if (!subscriber) {
      return notFound("SUBSCRIBER_NOT_FOUND", "Subscriber not found.", {
        subscriber_id: request.subscriberId,
      });
    }

    const instrument = await this.repo.getInstrumentByTicker(request.ticker);
    if (!instrument) {
      return notFound("INSTRUMENT_NOT_FOUND", "Instrument not found.", {
        ticker: request.ticker,
      });
    }

    const entitlement = await this.repo.getEntitlementByTier(subscriber.tier);
    if (!entitlement) {
      return serverError("ENTITLEMENT_CONFIG_MISSING", "Entitlement configuration missing for tier.", {
        tier: subscriber.tier,
      });
    }

    const endpoint = buildPricingEndpoint(instrument.ticker);
    const entitlementResult = checkEntitlements(
      subscriber,
      instrument,
      entitlement,
      request.requestedLatency,
      request.redistribution,
    );

    if (!entitlementResult.allowed) {
      try {
        await this.audit.writeAudit({
          subscriberId: subscriber.id,
          endpoint,
          instrumentId: instrument.id,
          licensedUse: false,
        });
      } catch {
        return serverError(
          "AUDIT_WRITE_FAILED",
          "Access could not be audited; request denied.",
          { endpoint },
        );
      }

      return {
        status: 403,
        body: {
          error: {
            code: entitlementResult.code,
            message: entitlementResult.message,
            details: entitlementResult.details,
          },
        },
      };
    }

    const cacheKey = pricingCache.buildKey({
      subscriberId: subscriber.id,
      ticker: instrument.ticker,
      requestedLatency: request.requestedLatency,
      servedLatency: entitlementResult.servedLatency,
      redistribution: request.redistribution,
    });

    const cached = pricingCache.get<PricingSuccessResponse>(cacheKey);
    if (cached) {
      try {
        await this.audit.writeAudit({
          subscriberId: subscriber.id,
          endpoint,
          instrumentId: instrument.id,
          licensedUse: true,
        });
      } catch {
        return serverError(
          "AUDIT_WRITE_FAILED",
          "Licensed data cannot be returned because audit logging failed.",
          { endpoint },
        );
      }

      return {
        status: 200,
        body: {
          ...cached,
          meta: { ...cached.meta, cache_hit: true },
        },
      };
    }

    const price = await this.repo.getInstrumentPrice(
      instrument.id,
      entitlementResult.servedLatency,
    );

    if (!price) {
      return notFound("PRICE_NOT_FOUND", "No price available for requested latency.", {
        ticker: instrument.ticker,
        latency: entitlementResult.servedLatency,
      });
    }

    try {
      await this.audit.writeAudit({
        subscriberId: subscriber.id,
        endpoint,
        instrumentId: instrument.id,
        licensedUse: true,
      });
    } catch {
      return serverError(
        "AUDIT_WRITE_FAILED",
        "Licensed data cannot be returned because audit logging failed.",
        { endpoint },
      );
    }

    const response: PricingSuccessResponse = {
      data: {
        instrument: {
          ticker: instrument.ticker,
          name: instrument.name,
          asset_class: instrument.asset_class,
          exchange: instrument.exchange,
          country: instrument.country,
        },
        price: {
          value: Number(price.price),
          currency: price.currency,
          latency: price.price_type,
          as_of_timestamp: price.as_of_timestamp,
        },
      },
      entitlement: {
        subscriber_id: subscriber.id,
        tier: subscriber.tier,
        requested_latency: request.requestedLatency,
        served_latency: entitlementResult.servedLatency,
        redistribution: request.redistribution,
        licensed_use: true,
      },
      meta: {
        api_version: "v1",
        cache_hit: false,
        as_of_timestamp: price.as_of_timestamp,
      },
    };

    pricingCache.set(cacheKey, response, entitlementResult.servedLatency);

    return { status: 200, body: response };
  }
}

function notFound(code: string, message: string, details: Record<string, unknown>): PricingOutcome {
  return { status: 404, body: { error: { code, message, details } } };
}

function serverError(code: string, message: string, details: Record<string, unknown>): PricingOutcome {
  return { status: 500, body: { error: { code, message, details } } };
}
