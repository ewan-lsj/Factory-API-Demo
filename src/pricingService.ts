import {
  buildCacheKey,
  cacheTtlForLatency,
  ENTITLEMENT_ERROR_CACHE_TTL_MS,
  ResponseCache,
} from "./cache.js";
import { evaluateEntitlements } from "./entitlements.js";
import type {
  EntitlementFailure,
  EntitlementPolicy,
  Instrument,
  InstrumentPrice,
  PricingRequest,
  PricingResult,
  QueryExecutor,
  Subscriber,
} from "./types.js";
import { PRICING_ENDPOINT } from "./types.js";

export interface PricingServiceDependencies {
  executor: QueryExecutor;
  cache?: ResponseCache<PricingResult>;
  auditWriter?: AuditWriter;
}

export type AuditWriter = (
  subscriberId: string,
  endpoint: string,
  instrumentId: string | null,
  licensedUse: boolean,
) => Promise<void>;

export class PricingService {
  private readonly cache: ResponseCache<PricingResult>;
  private readonly auditWriter: AuditWriter;

  constructor(private readonly deps: PricingServiceDependencies) {
    this.cache = deps.cache ?? new ResponseCache<PricingResult>();
    this.auditWriter =
      deps.auditWriter ??
      (async (subscriberId, endpoint, instrumentId, licensedUse) => {
        await this.writeAuditLog(subscriberId, endpoint, instrumentId, licensedUse);
      });
  }

  async getInstrumentPrice(request: PricingRequest): Promise<PricingResult> {
    const endpoint = PRICING_ENDPOINT.replace("{ticker}", request.ticker);

    const subscriber = await this.fetchSubscriber(request.subscriberId);
    if (!subscriber) {
      return this.recordDeniedAccess(
        request,
        endpoint,
        null,
        {
          status: 403,
          error: "ENTITLEMENT_REGION_DENIED",
          message: "Subscriber not found.",
        },
        request.requestedLatency,
      );
    }

    const instrument = await this.fetchInstrument(request.ticker);
    if (!instrument) {
      return {
        status: 403,
        error: "ENTITLEMENT_ASSET_CLASS_DENIED",
        message: `Instrument ${request.ticker} was not found.`,
      };
    }

    const policy = await this.fetchEntitlementPolicy(subscriber.tier);
    if (!policy) {
      return this.recordDeniedAccess(
        request,
        endpoint,
        instrument.id,
        {
          status: 403,
          error: "ENTITLEMENT_REGION_DENIED",
          message: `No entitlement policy configured for tier ${subscriber.tier}.`,
        },
        request.requestedLatency,
      );
    }

    const entitlementResult = evaluateEntitlements(
      request,
      subscriber,
      instrument,
      policy,
    );

    if ("status" in entitlementResult) {
      return this.recordDeniedAccess(
        request,
        endpoint,
        instrument.id,
        entitlementResult,
        request.requestedLatency,
      );
    }

    const { effectiveLatency, latencyDowngrade } = entitlementResult;
    const cacheKey = buildCacheKey({
      subscriberId: request.subscriberId,
      ticker: request.ticker,
      requestedLatency: request.requestedLatency,
      effectiveLatency,
      redistributionIntent: request.redistributionIntent,
      outcome: "success",
    });

    const cached = this.cache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const price = await this.fetchPrice(request.ticker, effectiveLatency);
    if (!price) {
      return this.recordDeniedAccess(
        request,
        endpoint,
        instrument.id,
        {
          status: 403,
          error: "ENTITLEMENT_LATENCY_DENIED",
          message: `No ${effectiveLatency} price is available for ${request.ticker}.`,
        },
        effectiveLatency,
      );
    }

    if (price.price_type === "real_time" && !policy.latency_scope.includes("real_time")) {
      return this.recordDeniedAccess(
        request,
        endpoint,
        instrument.id,
        {
          status: 403,
          error: "ENTITLEMENT_LATENCY_DENIED",
          message: "Real-time price data is not licensed for this subscriber.",
        },
        effectiveLatency,
      );
    }

    try {
      await this.auditWriter(request.subscriberId, endpoint, instrument.id, true);
    } catch {
      return {
        status: 403,
        error: "ENTITLEMENT_LATENCY_DENIED",
        message: "Pricing access could not be audited; request denied.",
      };
    }

    const success: PricingResult = {
      status: 200,
      data: price,
      latencyDowngrade,
    };

    this.cache.set(cacheKey, success, cacheTtlForLatency(effectiveLatency));
    return success;
  }

  private async recordDeniedAccess(
    request: PricingRequest,
    endpoint: string,
    instrumentId: string | null,
    failure: EntitlementFailure,
    effectiveLatency: PricingRequest["requestedLatency"],
  ): Promise<EntitlementFailure> {
    const cacheKey = buildCacheKey({
      subscriberId: request.subscriberId,
      ticker: request.ticker,
      requestedLatency: request.requestedLatency,
      effectiveLatency,
      redistributionIntent: request.redistributionIntent,
      outcome: "error",
    });

    const cached = this.cache.get(cacheKey);
    if (cached && "status" in cached && cached.status === 403) {
      return cached;
    }

    if (instrumentId) {
      try {
        await this.auditWriter(request.subscriberId, endpoint, instrumentId, false);
      } catch {
        // Audit failures on denied access should not suppress the entitlement error.
      }
    }

    this.cache.set(cacheKey, failure, ENTITLEMENT_ERROR_CACHE_TTL_MS);
    return failure;
  }

  private async fetchSubscriber(subscriberId: string): Promise<Subscriber | undefined> {
    const rows = await this.deps.executor.query<Subscriber>("get-subscriber-by-id", [
      subscriberId,
    ]);
    return rows[0];
  }

  private async fetchInstrument(ticker: string): Promise<Instrument | undefined> {
    const rows = await this.deps.executor.query<Instrument>("get-instrument-by-ticker", [
      ticker,
    ]);
    return rows[0];
  }

  private async fetchEntitlementPolicy(
    tier: Subscriber["tier"],
  ): Promise<EntitlementPolicy | undefined> {
    const rows = await this.deps.executor.query<EntitlementPolicy>(
      "get-entitlements-by-tier",
      [tier],
    );
    return rows[0];
  }

  private async fetchPrice(
    ticker: string,
    priceType: PricingRequest["requestedLatency"],
  ): Promise<InstrumentPrice | undefined> {
    const rows = await this.deps.executor.query<InstrumentPrice>("get-instrument-price", [
      ticker,
      priceType,
    ]);
    return rows[0];
  }

  private async writeAuditLog(
    subscriberId: string,
    endpoint: string,
    instrumentId: string | null,
    licensedUse: boolean,
  ): Promise<void> {
    await this.deps.executor.query("insert-usage-audit-log", [
      subscriberId,
      endpoint,
      instrumentId,
      licensedUse,
    ]);
  }
}
