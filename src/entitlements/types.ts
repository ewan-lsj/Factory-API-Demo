export type Latency = 'real_time' | 'delayed' | 'eod';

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
  price_type: Latency;
  as_of_timestamp: string;
  created_at: string;
}

export interface Entitlement {
  subscriber_tier: SubscriberTier;
  asset_class_scope: AssetClass[];
  latency_scope: Latency[];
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
  | 'ENTITLEMENT_POLICY_NOT_FOUND'
  | 'ENTITLEMENT_ASSET_CLASS_DENIED'
  | 'ENTITLEMENT_LATENCY_DENIED'
  | 'ENTITLEMENT_REGION_DENIED'
  | 'ENTITLEMENT_REDISTRIBUTION_DENIED';

export interface EntitlementDecision {
  allowed: boolean;
  code?: EntitlementErrorCode;
  message?: string;
  servedLatency?: Latency;
  latencyDowngraded?: boolean;
  downgradeMessage?: string;
}

export interface PricingSuccessBody {
  instrument: {
    ticker: string;
    name: string;
    asset_class: string;
    exchange: string;
    country: string;
  };
  price: {
    value: number;
    currency: string;
    price_type: Latency;
    as_of_timestamp: string;
  };
  entitlement: {
    subscriber_id: string;
    subscriber_tier: string;
    requested_latency: Latency;
    served_latency: Latency;
    redistribution_intent: boolean;
  };
  latency_downgraded: boolean;
  downgrade_message?: string;
}
