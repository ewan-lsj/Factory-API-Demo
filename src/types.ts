export type SubscriberTier = "real_time" | "delayed_15min" | "end_of_day";
export type Latency = "real_time" | "delayed" | "eod";
export type AssetClass = "equity" | "fixed_income" | "fx" | "index";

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
  asset_class: AssetClass;
  exchange: string;
  country: string;
}

export interface Entitlements {
  subscriber_tier: SubscriberTier;
  asset_class_scope: AssetClass[];
  latency_scope: Latency[];
  region_scope: string[];
  redistribution_scope: boolean;
}

export interface PriceRow {
  id: string;
  instrument_id: string;
  price: string;
  currency: string;
  price_type: Latency;
  as_of_timestamp: string;
}

export type EntitlementErrorCode =
  | "ENTITLEMENT_LATENCY_DENIED"
  | "ENTITLEMENT_ASSET_CLASS_DENIED"
  | "ENTITLEMENT_REGION_DENIED"
  | "ENTITLEMENT_REDISTRIBUTION_DENIED";

export interface LatencyDowngrade {
  requested: Latency;
  served: Latency;
  message: string;
}

export interface EntitlementSuccess {
  allowed: true;
  effectiveLatency: Latency;
  downgrade?: LatencyDowngrade;
}

export interface EntitlementFailure {
  allowed: false;
  errorCode: EntitlementErrorCode;
  message: string;
}

export type EntitlementResult = EntitlementSuccess | EntitlementFailure;

export interface EntitlementRequest {
  subscriber: Subscriber;
  instrument: Instrument;
  entitlements: Entitlements;
  requestedLatency: Latency;
  redistributionRequested: boolean;
}

export interface PricingResponse {
  ticker: string;
  latency: Latency;
  requested_latency: Latency;
  downgrade?: LatencyDowngrade;
  prices: Array<{
    price: string;
    currency: string;
    price_type: Latency;
    as_of_timestamp: string;
  }>;
}

export interface EntitlementErrorBody {
  error: EntitlementErrorCode;
  message: string;
}
