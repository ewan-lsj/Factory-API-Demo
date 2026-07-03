import { describe, expect, it } from "vitest";
import { evaluateEntitlements } from "../src/entitlements/index.js";
import type { EntitlementRequest, Entitlements, Instrument, Subscriber } from "../src/types.js";

const baseSubscriber: Subscriber = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Real Time Corp",
  tier: "real_time",
  region: "US",
  redistribution_allowed: false,
};

const baseInstrument: Instrument = {
  id: "22222222-2222-2222-2222-222222222222",
  ticker: "AAPL",
  name: "Apple Inc",
  asset_class: "equity",
  exchange: "NASDAQ",
  country: "US",
};

const realTimeEntitlements: Entitlements = {
  subscriber_tier: "real_time",
  asset_class_scope: ["equity", "fixed_income", "fx", "index"],
  latency_scope: ["real_time", "delayed", "eod"],
  region_scope: ["US", "UK", "EU"],
  redistribution_scope: false,
};

const delayedEntitlements: Entitlements = {
  subscriber_tier: "delayed_15min",
  asset_class_scope: ["equity", "index"],
  latency_scope: ["delayed", "eod"],
  region_scope: ["US", "EU"],
  redistribution_scope: false,
};

function buildRequest(overrides: Partial<EntitlementRequest>): EntitlementRequest {
  return {
    subscriber: baseSubscriber,
    instrument: baseInstrument,
    entitlements: realTimeEntitlements,
    requestedLatency: "real_time",
    redistributionRequested: false,
    ...overrides,
  };
}

describe("evaluateEntitlements", () => {
  it("allows entitled real_time access", () => {
    const result = evaluateEntitlements(buildRequest({}));
    expect(result.allowed).toBe(true);
    if (result.allowed) {
      expect(result.effectiveLatency).toBe("real_time");
      expect(result.downgrade).toBeUndefined();
    }
  });

  it("denies asset class outside scope", () => {
    const result = evaluateEntitlements(
      buildRequest({
        instrument: { ...baseInstrument, asset_class: "fx" },
        entitlements: delayedEntitlements,
        subscriber: { ...baseSubscriber, tier: "delayed_15min" },
      })
    );
    expect(result).toEqual({
      allowed: false,
      errorCode: "ENTITLEMENT_ASSET_CLASS_DENIED",
      message: expect.stringContaining("fx"),
    });
  });

  it("denies region outside scope", () => {
    const result = evaluateEntitlements(
      buildRequest({
        subscriber: { ...baseSubscriber, region: "APAC" },
      })
    );
    expect(result).toEqual({
      allowed: false,
      errorCode: "ENTITLEMENT_REGION_DENIED",
      message: expect.stringContaining("APAC"),
    });
  });

  it("denies redistribution when not allowed", () => {
    const result = evaluateEntitlements(
      buildRequest({
        redistributionRequested: true,
        entitlements: { ...realTimeEntitlements, redistribution_scope: false },
      })
    );
    expect(result).toEqual({
      allowed: false,
      errorCode: "ENTITLEMENT_REDISTRIBUTION_DENIED",
      message: expect.stringContaining("redistribute"),
    });
  });

  it("downgrades real_time request for delayed subscriber", () => {
    const result = evaluateEntitlements(
      buildRequest({
        subscriber: { ...baseSubscriber, tier: "delayed_15min", region: "US" },
        entitlements: delayedEntitlements,
        requestedLatency: "real_time",
      })
    );
    expect(result.allowed).toBe(true);
    if (result.allowed) {
      expect(result.effectiveLatency).toBe("delayed");
      expect(result.downgrade).toEqual({
        requested: "real_time",
        served: "delayed",
        message: expect.stringContaining("not entitled"),
      });
    }
  });

  it("never serves real_time to non-real_time subscriber", () => {
    const result = evaluateEntitlements(
      buildRequest({
        subscriber: { ...baseSubscriber, tier: "end_of_day", region: "US" },
        entitlements: {
          ...delayedEntitlements,
          subscriber_tier: "end_of_day",
          latency_scope: ["eod"],
        },
        requestedLatency: "real_time",
      })
    );
    expect(result.allowed).toBe(true);
    if (result.allowed) {
      expect(result.effectiveLatency).not.toBe("real_time");
      expect(result.effectiveLatency).toBe("eod");
    }
  });
});
