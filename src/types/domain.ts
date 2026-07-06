export type PriceType = 'real_time' | 'delayed' | 'eod';

export type SubscriberTier = 'real_time' | 'delayed_15min' | 'end_of_day';

export type AssetClass = 'equity' | 'fixed_income' | 'fx' | 'index';

export type Region = 'AMER' | 'EMEA' | 'APAC';

export interface Subscriber {
  id: string;
  name: string;
  tier: SubscriberTier;
  region: Region;
  redistribution_allowed: boolean;
  created_at: string;
}

export interface Instrument {
  id: string;
  ticker: string;
  name: string;
  asset_class: AssetClass;
  exchange: string;
  country: string;
  created_at: string;
}

export interface Price {
  id: string;
  instrument_id: string;
  price: number;
  currency: string;
  price_type: PriceType;
  as_of_timestamp: string;
  created_at: string;
}

export interface Entitlement {
  subscriber_tier: SubscriberTier;
  asset_class_scope: AssetClass[];
  latency_scope: PriceType[];
  region_scope: Region[];
  redistribution_scope: boolean;
  created_at: string;
}

export interface UsageAuditEntry {
  id: string;
  subscriber_id: string;
  endpoint: string;
  instrument_id: string;
  accessed_at: string;
  licensed_use: boolean;
}

export type EntitlementErrorCode =
  | 'SUBSCRIBER_NOT_FOUND'
  | 'INSTRUMENT_NOT_FOUND'
  | 'ENTITLEMENT_ASSET_CLASS_DENIED'
  | 'ENTITLEMENT_LATENCY_DENIED'
  | 'ENTITLEMENT_REGION_DENIED'
  | 'ENTITLEMENT_REDISTRIBUTION_DENIED';

export interface EntitlementDecision {
  allowed: boolean;
  code?: EntitlementErrorCode;
  message?: string;
}

export interface PricingSuccessResponse {
  ticker: string;
  instrument_id: string;
  price_type: PriceType;
  price: number;
  currency: string;
  as_of_timestamp: string;
  subscriber_tier: SubscriberTier;
  redistribution: boolean;
}

export interface EntitlementErrorResponse {
  error: EntitlementErrorCode;
  message: string;
}
