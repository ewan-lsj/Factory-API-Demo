export type Latency = "real_time" | "delayed" | "eod";

export type EntitlementDenialCode =
  | "ENTITLEMENT_LATENCY_DENIED"
  | "ENTITLEMENT_ASSET_CLASS_DENIED"
  | "ENTITLEMENT_REGION_DENIED"
  | "ENTITLEMENT_REDISTRIBUTION_DENIED";

export type Subscriber = {
  id: string;
  name: string;
  tier: "real_time" | "delayed_15min" | "end_of_day";
  region: "AMER" | "EMEA" | "APAC";
  redistributionAllowed: boolean;
};

export type Instrument = {
  id: string;
  ticker: string;
  assetClass: "equity" | "fixed_income" | "fx" | "index";
};

export type EntitlementPolicy = {
  subscriberTier: "real_time" | "delayed_15min" | "end_of_day";
  assetClassScope: string[];
  latencyScope: Latency[];
  regionScope: ("AMER" | "EMEA" | "APAC")[];
  redistributionScope: boolean;
};

export type EntitlementRequest = {
  requestedLatency: Latency;
  redistributionRequested: boolean;
};

export type EntitlementAllow = {
  allowed: true;
};

export type EntitlementDeny = {
  allowed: false;
  code: EntitlementDenialCode;
  message: string;
};

export type EntitlementDecision = EntitlementAllow | EntitlementDeny;
