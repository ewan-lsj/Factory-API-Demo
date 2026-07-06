export type Latency = "real_time" | "delayed" | "eod";
export type SubscriberTier = "real_time" | "delayed_15min" | "end_of_day";
export type AssetClass = "equity" | "fixed_income" | "fx" | "index";
export type Region = "AMER" | "EMEA" | "APAC";

export interface Subscriber {
  id: string;
  name: string;
  tier: SubscriberTier;
  region: Region;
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

export interface Price {
  id: string;
  instrument_id: string;
  price: number;
  currency: string;
  price_type: Latency;
  as_of_timestamp: string;
}

export interface Entitlement {
  subscriber_tier: SubscriberTier;
  asset_class_scope: AssetClass[];
  latency_scope: Latency[];
  region_scope: Region[];
  redistribution_scope: boolean;
}

export type EntitlementErrorCode =
  | "ENTITLEMENT_LATENCY_DENIED"
  | "ENTITLEMENT_ASSET_CLASS_DENIED"
  | "ENTITLEMENT_REGION_DENIED"
  | "ENTITLEMENT_REDISTRIBUTION_DENIED";

export interface EntitlementAllowed {
  allowed: true;
  servedLatency: Latency;
}

export interface EntitlementDenied {
  allowed: false;
  code: EntitlementErrorCode;
  message: string;
  details: Record<string, unknown>;
}

export type EntitlementResult = EntitlementAllowed | EntitlementDenied;

export interface PricingRequest {
  subscriberId: string;
  ticker: string;
  requestedLatency: Latency;
  redistribution: boolean;
}

export interface PricingSuccessResponse {
  data: {
    instrument: Pick<Instrument, "ticker" | "name" | "asset_class" | "exchange" | "country">;
    price: {
      value: number;
      currency: string;
      latency: Latency;
      as_of_timestamp: string;
    };
  };
  entitlement: {
    subscriber_id: string;
    tier: SubscriberTier;
    requested_latency: Latency;
    served_latency: Latency;
    redistribution: boolean;
    licensed_use: true;
  };
  meta: {
    api_version: "v1";
    cache_hit: boolean;
    as_of_timestamp: string;
  };
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}
