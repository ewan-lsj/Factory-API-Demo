import { describe, it, expect } from "vitest";
import { checkEntitlements, resolveDowngradeLatency } from "../src/lib/entitlements.js";
import type {
  Entitlements,
  Instrument,
  Subscriber,
} from "../src/types.js";

const baseSubscriber: Subscriber = {
  id: "sub-1",
  name: "Test Subscriber",
  tier: "delayed_15min",
  region: "EMEA",
  redistribution_allowed: false,
};

const baseInstrument: Instrument = {
  id: "inst-1",
  ticker: "AAPL",
  name: "Apple Inc.",
  asset_class: "equity",
  exchange: "NASDAQ",
  country: "US",
};

const delayedEntitlements: Entitlements = {
  subscriber_tier: "delayed_15min",
  asset_class_scope: ["equity", "fixed_income", "fx", "index"],
  latency_scope: ["delayed", "eod"],
  region_scope: ["EMEA", "AMER"],
  redistribution_scope: false,
};

describe("checkEntitlements", () => {
  it("allows entitled delayed access", () => {
    const result = checkEntitlements(
      baseSubscriber,
      baseInstrument,
      delayedEntitlements,
      "delayed",
      false,
    );
    expect(result.allowed).toBe(true);
    expect(result.effectiveLatency).toBe("delayed");
    expect(result.downgraded).toBe(false);
  });

  it("downgrades real_time to delayed for delayed_15min subscriber", () => {
    const result = checkEntitlements(
      baseSubscriber,
      baseInstrument,
      delayedEntitlements,
      "real_time",
      false,
    );
    expect(result.allowed).toBe(true);
    expect(result.effectiveLatency).toBe("delayed");
    expect(result.downgraded).toBe(true);
    expect(result.downgradeMessage).toContain("real_time");
    expect(result.downgradeMessage).toContain("delayed");
  });

  it("denies asset class not in scope", () => {
    const fxInstrument: Instrument = { ...baseInstrument, asset_class: "fx" };
    const equityOnly: Entitlements = {
      ...delayedEntitlements,
      asset_class_scope: ["equity"],
    };
    const result = checkEntitlements(
      baseSubscriber,
      fxInstrument,
      equityOnly,
      "delayed",
      false,
    );
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("ENTITLEMENT_ASSET_CLASS_DENIED");
  });

  it("denies region not in scope", () => {
    const apacSubscriber: Subscriber = { ...baseSubscriber, region: "APAC" };
    const result = checkEntitlements(
      apacSubscriber,
      baseInstrument,
      delayedEntitlements,
      "delayed",
      false,
    );
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("ENTITLEMENT_REGION_DENIED");
  });

  it("denies redistribution when not allowed", () => {
    const result = checkEntitlements(
      baseSubscriber,
      baseInstrument,
      delayedEntitlements,
      "delayed",
      true,
    );
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("ENTITLEMENT_REDISTRIBUTION_DENIED");
  });

  it("denies latency when no downgrade available", () => {
    const eodOnly: Entitlements = {
      ...delayedEntitlements,
      latency_scope: ["eod"],
    };
    const result = checkEntitlements(
      baseSubscriber,
      baseInstrument,
      eodOnly,
      "real_time",
      false,
    );
    expect(result.allowed).toBe(true);
    expect(result.effectiveLatency).toBe("eod");
    expect(result.downgraded).toBe(true);
  });

  it("returns ENTITLEMENT_LATENCY_DENIED when no latency available at all", () => {
    const noLatency: Entitlements = {
      ...delayedEntitlements,
      latency_scope: [],
    };
    const result = checkEntitlements(
      baseSubscriber,
      baseInstrument,
      noLatency,
      "real_time",
      false,
    );
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("ENTITLEMENT_LATENCY_DENIED");
  });
});

describe("resolveDowngradeLatency", () => {
  it("downgrades real_time to delayed", () => {
    expect(resolveDowngradeLatency("real_time", ["delayed", "eod"])).toBe(
      "delayed",
    );
  });

  it("downgrades real_time to eod when delayed not available", () => {
    expect(resolveDowngradeLatency("real_time", ["eod"])).toBe("eod");
  });

  it("never returns real_time as downgrade", () => {
    expect(resolveDowngradeLatency("delayed", ["real_time"])).toBe(undefined);
  });

  it("returns undefined when no lower tier available", () => {
    expect(resolveDowngradeLatency("eod", ["eod"])).toBe(undefined);
  });
});
