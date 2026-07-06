import type { SupabaseClient } from "@supabase/supabase-js";
import {
  pricingEndpointForTicker,
  writeUsageAudit,
} from "../audit/writeUsageAudit.js";
import {
  ENTITLEMENT_ERROR_TTL_MS,
  TtlCache,
  latencyTtlMs,
} from "../cache/ttlCache.js";
import { checkEntitlements } from "../entitlements/checkEntitlements.js";
import type { EntitlementDenialCode, Latency } from "../entitlements/types.js";
import {
  executeSqlTemplate,
  type EntitlementRow,
  type InstrumentPriceRow,
  type SubscriberRow,
} from "../sql/executeSqlTemplate.js";

export type GetInstrumentPriceInput = {
  subscriberId: string;
  ticker: string;
  latency: Latency;
  redistributionRequested: boolean;
};

export type PriceSuccess = {
  status: 200;
  body: {
    ticker: string;
    instrument_name: string;
    asset_class: string;
    exchange: string;
    country: string;
    price: string;
    currency: string;
    price_type: Latency;
    as_of_timestamp: string;
    served_latency: Latency;
  };
};

export type PriceEntitlementError = {
  status: 403;
  body: {
    error: string;
    code: EntitlementDenialCode;
    message: string;
  };
};

export type PriceNotFound = {
  status: 404;
  body: {
    error: string;
    code: "SUBSCRIBER_NOT_FOUND" | "INSTRUMENT_NOT_FOUND" | "ENTITLEMENT_POLICY_NOT_FOUND";
    message: string;
  };
};

export type PriceAuditFailure = {
  status: 503;
  body: {
    error: string;
    code: "AUDIT_WRITE_FAILED";
    message: string;
  };
};

export type GetInstrumentPriceResult =
  | PriceSuccess
  | PriceEntitlementError
  | PriceNotFound
  | PriceAuditFailure;

type CacheValue = GetInstrumentPriceResult;

const responseCache = new TtlCache<CacheValue>();

export function resetPricingCacheForTests(): void {
  responseCache.clear();
}

function cacheKey(input: GetInstrumentPriceInput): string {
  return [
    input.subscriberId,
    input.ticker.toUpperCase(),
    input.latency,
    input.redistributionRequested ? "redist:1" : "redist:0",
  ].join("|");
}

function mapSubscriber(row: SubscriberRow) {
  return {
    id: row.id,
    name: row.name,
    tier: row.tier,
    region: row.region,
    redistributionAllowed: row.redistribution_allowed,
  };
}

function mapPolicy(row: EntitlementRow) {
  return {
    subscriberTier: row.subscriber_tier,
    assetClassScope: row.asset_class_scope,
    latencyScope: row.latency_scope,
    regionScope: row.region_scope,
    redistributionScope: row.redistribution_scope,
  };
}

export async function getInstrumentPrice(
  supabase: SupabaseClient,
  input: GetInstrumentPriceInput,
): Promise<GetInstrumentPriceResult> {
  const key = cacheKey(input);
  const cached = responseCache.get(key);
  if (cached) return cached;

  const subscriberRow = (await executeSqlTemplate(supabase, "get-subscriber", {
    subscriberId: input.subscriberId,
  })) as SubscriberRow | null;

  if (!subscriberRow) {
    const result: PriceNotFound = {
      status: 404,
      body: {
        error: "Not Found",
        code: "SUBSCRIBER_NOT_FOUND",
        message: `Subscriber '${input.subscriberId}' was not found.`,
      },
    };
    return result;
  }

  const priceRow = (await executeSqlTemplate(supabase, "get-instrument-price", {
    ticker: input.ticker,
    priceType: input.latency,
  })) as InstrumentPriceRow | null;

  if (!priceRow) {
    const result: PriceNotFound = {
      status: 404,
      body: {
        error: "Not Found",
        code: "INSTRUMENT_NOT_FOUND",
        message: `No price found for ticker '${input.ticker}' at latency '${input.latency}'.`,
      },
    };
    return result;
  }

  const entitlementRow = (await executeSqlTemplate(supabase, "get-entitlement", {
    subscriberTier: subscriberRow.tier,
  })) as EntitlementRow | null;

  if (!entitlementRow) {
    const result: PriceNotFound = {
      status: 404,
      body: {
        error: "Not Found",
        code: "ENTITLEMENT_POLICY_NOT_FOUND",
        message: `No entitlement policy found for tier '${subscriberRow.tier}'.`,
      },
    };
    return result;
  }

  const subscriber = mapSubscriber(subscriberRow);
  const policy = mapPolicy(entitlementRow);
  const endpoint = pricingEndpointForTicker(priceRow.ticker);

  const decision = checkEntitlements(
    subscriber,
    {
      id: priceRow.instrument_id,
      ticker: priceRow.ticker,
      assetClass: priceRow.asset_class,
    },
    policy,
    {
      requestedLatency: input.latency,
      redistributionRequested: input.redistributionRequested,
    },
  );

  if (!decision.allowed) {
    const audit = await writeUsageAudit(supabase, {
      subscriberId: subscriber.id,
      endpoint,
      instrumentId: priceRow.instrument_id,
      licensedUse: false,
    });

    if (!audit.success) {
      const result: PriceAuditFailure = {
        status: 503,
        body: {
          error: "Service Unavailable",
          code: "AUDIT_WRITE_FAILED",
          message: "Denied access could not be audited; request failed closed.",
        },
      };
      return result;
    }

    const result: PriceEntitlementError = {
      status: 403,
      body: {
        error: "Forbidden",
        code: decision.code,
        message: decision.message,
      },
    };
    responseCache.set(key, result, ENTITLEMENT_ERROR_TTL_MS);
    return result;
  }

  const audit = await writeUsageAudit(supabase, {
    subscriberId: subscriber.id,
    endpoint,
    instrumentId: priceRow.instrument_id,
    licensedUse: true,
  });

  if (!audit.success) {
    const result: PriceAuditFailure = {
      status: 503,
      body: {
        error: "Service Unavailable",
        code: "AUDIT_WRITE_FAILED",
        message: "Licensed pricing could not be audited; request failed closed.",
      },
    };
    return result;
  }

  const result: PriceSuccess = {
    status: 200,
    body: {
      ticker: priceRow.ticker,
      instrument_name: priceRow.instrument_name,
      asset_class: priceRow.asset_class,
      exchange: priceRow.exchange,
      country: priceRow.country,
      price: priceRow.price,
      currency: priceRow.currency,
      price_type: priceRow.price_type,
      as_of_timestamp: priceRow.as_of_timestamp,
      served_latency: priceRow.price_type,
    },
  };

  responseCache.set(key, result, latencyTtlMs(input.latency));
  return result;
}
