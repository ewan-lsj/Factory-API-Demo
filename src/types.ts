export type SubscriberTier = "real_time" | "delayed_15min" | "end_of_day";
export type PriceLatency = "real_time" | "delayed" | "eod";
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
  latency_scope: PriceLatency[];
  region_scope: string[];
  redistribution_scope: boolean;
}

export interface PriceRow {
  id: string;
  price: number;
  currency: string;
  price_type: PriceLatency;
  as_of_timestamp: string;
  instrument_id: string;
  ticker: string;
  name: string;
  asset_class: AssetClass;
  exchange: string;
  country: string;
}

export type EntitlementErrorCode =
  | "ENTITLEMENT_ASSET_CLASS_DENIED"
  | "ENTITLEMENT_REGION_DENIED"
  | "ENTITLEMENT_REDISTRIBUTION_DENIED"
  | "ENTITLEMENT_LATENCY_DENIED";

export interface EntitlementError {
  code: EntitlementErrorCode;
  message: string;
}

export interface EntitlementResult {
  allowed: boolean;
  error?: EntitlementError;
  effectiveLatency?: PriceLatency;
  downgraded?: boolean;
  downgradeMessage?: string;
}

export interface PriceResponse {
  ticker: string;
  instrument_id: string;
  price: number;
  currency: string;
  price_type: PriceLatency;
  as_of_timestamp: string;
  requested_latency: PriceLatency;
  effective_latency: PriceLatency;
  downgraded: boolean;
  downgrade_message?: string;
}

export interface EntitlementErrorResponse {
  error: EntitlementErrorCode;
  message: string;
}
