export type LatencyScope = "real_time" | "delayed" | "eod";

export type SubscriberTier = "real_time" | "delayed_15min" | "end_of_day";

export type EntitlementErrorCode =
  | "ENTITLEMENT_LATENCY_DENIED"
  | "ENTITLEMENT_ASSET_CLASS_DENIED"
  | "ENTITLEMENT_REGION_DENIED"
  | "ENTITLEMENT_REDISTRIBUTION_DENIED";

export interface Subscriber {
  id: string;
  name: string;
  tier: SubscriberTier;
  region: string;
  redistribution_allowed: boolean;
}

export interface Instrument {
  id: string;
  ticker: string;
  name: string;
  asset_class: string;
  exchange: string;
  country: string;
}

export interface EntitlementPolicy {
  subscriber_tier: SubscriberTier;
  asset_class_scope: string[];
  latency_scope: LatencyScope[];
  region_scope: string[];
  redistribution_scope: boolean;
}

export interface InstrumentPrice {
  instrument_id: string;
  ticker: string;
  instrument_name: string;
  asset_class: string;
  exchange: string;
  country: string;
  price: string;
  currency: string;
  price_type: LatencyScope;
  as_of_timestamp: string;
}

export interface AuditLogEntry {
  id: string;
  subscriber_id: string;
  endpoint: string;
  instrument_id: string | null;
  accessed_at: string;
  licensed_use: boolean;
}

export interface PricingRequest {
  subscriberId: string;
  ticker: string;
  requestedLatency: LatencyScope;
  redistributionIntent: boolean;
}

export interface EntitlementFailure {
  status: 403;
  error: EntitlementErrorCode;
  message: string;
}

export interface LatencyDowngrade {
  requestedLatency: LatencyScope;
  effectiveLatency: LatencyScope;
  downgradeMessage: string;
}

export interface PricingSuccess {
  status: 200;
  data: InstrumentPrice;
  latencyDowngrade?: LatencyDowngrade;
}

export type PricingResult = PricingSuccess | EntitlementFailure;

export interface QueryExecutor {
  query<T = Record<string, unknown>>(
    templateName: string,
    params: unknown[],
  ): Promise<T[]>;
}

export const PRICING_ENDPOINT =
  "/api/v1/pricing/instruments/{ticker}/prices";

export const LATENCY_ORDER: LatencyScope[] = ["real_time", "delayed", "eod"];
