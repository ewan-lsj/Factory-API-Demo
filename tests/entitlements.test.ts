import { describe, expect, it } from "vitest";
import { checkEntitlements } from "../src/entitlements/checkEntitlements.js";

const baseSubscriber = {
  id: "00000000-0000-0000-0000-000000000101",
  name: "Global Quant Feeds",
  tier: "real_time" as const,
  region: "AMER" as const,
  redistributionAllowed: true,
};

const baseInstrument = {
  id: "00000000-0000-0000-0000-000000000204",
  ticker: "AAPL.O",
  assetClass: "equity" as const,
};

const realTimePolicy = {
  subscriberTier: "real_time" as const,
  assetClassScope: ["equity", "fixed_income", "fx", "index"],
  latencyScope: ["real_time", "delayed", "eod"] as const,
  regionScope: ["AMER", "EMEA", "APAC"] as const,
  redistributionScope: true,
};

describe("checkEntitlements", () => {
  it("allows entitled real-time access", () => {
    const decision = checkEntitlements(
      baseSubscriber,
      baseInstrument,
      realTimePolicy,
      { requestedLatency: "real_time", redistributionRequested: false },
    );
    expect(decision).toEqual({ allowed: true });
  });

  it("denies real_time latency for delayed tier", () => {
    const decision = checkEntitlements(
      {
        ...baseSubscriber,
        tier: "delayed_15min",
        redistributionAllowed: false,
      },
      baseInstrument,
      {
        subscriberTier: "delayed_15min",
        assetClassScope: ["equity", "fixed_income", "fx"],
        latencyScope: ["delayed", "eod"],
        regionScope: ["AMER", "EMEA"],
        redistributionScope: false,
      },
      { requestedLatency: "real_time", redistributionRequested: false },
    );
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.code).toBe("ENTITLEMENT_LATENCY_DENIED");
    }
  });

  it("denies non-equity asset class for end_of_day tier", () => {
    const decision = checkEntitlements(
      {
        ...baseSubscriber,
        tier: "end_of_day",
        region: "EMEA",
        redistributionAllowed: false,
      },
      { ...baseInstrument, assetClass: "fx" },
      {
        subscriberTier: "end_of_day",
        assetClassScope: ["equity"],
        latencyScope: ["eod"],
        regionScope: ["EMEA"],
        redistributionScope: false,
      },
      { requestedLatency: "eod", redistributionRequested: false },
    );
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.code).toBe("ENTITLEMENT_ASSET_CLASS_DENIED");
    }
  });

  it("denies APAC region for delayed tier", () => {
    const decision = checkEntitlements(
      {
        ...baseSubscriber,
        tier: "delayed_15min",
        region: "APAC",
        redistributionAllowed: false,
      },
      baseInstrument,
      {
        subscriberTier: "delayed_15min",
        assetClassScope: ["equity", "fixed_income", "fx"],
        latencyScope: ["delayed", "eod"],
        regionScope: ["AMER", "EMEA"],
        redistributionScope: false,
      },
      { requestedLatency: "delayed", redistributionRequested: false },
    );
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.code).toBe("ENTITLEMENT_REGION_DENIED");
    }
  });

  it("denies redistribution when subscriber is not allowed", () => {
    const decision = checkEntitlements(
      {
        ...baseSubscriber,
        redistributionAllowed: false,
      },
      baseInstrument,
      realTimePolicy,
      { requestedLatency: "real_time", redistributionRequested: true },
    );
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.code).toBe("ENTITLEMENT_REDISTRIBUTION_DENIED");
    }
  });
});
