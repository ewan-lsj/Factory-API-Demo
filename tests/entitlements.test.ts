import { describe, expect, it } from "vitest";
import { checkEntitlements } from "../src/modules/entitlements.js";
import type { Entitlement, Instrument, Subscriber } from "../src/types.js";

const realTimeSubscriber: Subscriber = {
  id: "00000000-0000-0000-0000-000000000101",
  name: "Global Quant Feeds",
  tier: "real_time",
  region: "AMER",
  redistribution_allowed: true,
};

const delayedSubscriber: Subscriber = {
  id: "00000000-0000-0000-0000-000000000105",
  name: "NorthStar Analytics",
  tier: "delayed_15min",
  region: "AMER",
  redistribution_allowed: false,
};

const eodSubscriber: Subscriber = {
  id: "00000000-0000-0000-0000-000000000110",
  name: "Meadow Retail Terminal",
  tier: "end_of_day",
  region: "EMEA",
  redistribution_allowed: false,
};

const equityInstrument: Instrument = {
  id: "00000000-0000-0000-0000-000000000204",
  ticker: "AAPL.O",
  name: "Apple Inc",
  asset_class: "equity",
  exchange: "XNAS",
  country: "US",
};

const fxInstrument: Instrument = {
  ...equityInstrument,
  id: "00000000-0000-0000-0000-000000000220",
  ticker: "EURUSD",
  asset_class: "fx",
};

const entitlements: Record<Subscriber["tier"], Entitlement> = {
  real_time: {
    subscriber_tier: "real_time",
    asset_class_scope: ["equity", "fixed_income", "fx", "index"],
    latency_scope: ["real_time", "delayed", "eod"],
    region_scope: ["AMER", "EMEA", "APAC"],
    redistribution_scope: true,
  },
  delayed_15min: {
    subscriber_tier: "delayed_15min",
    asset_class_scope: ["equity", "fixed_income", "fx"],
    latency_scope: ["delayed", "eod"],
    region_scope: ["AMER", "EMEA"],
    redistribution_scope: false,
  },
  end_of_day: {
    subscriber_tier: "end_of_day",
    asset_class_scope: ["equity"],
    latency_scope: ["eod"],
    region_scope: ["EMEA"],
    redistribution_scope: false,
  },
};

describe("checkEntitlements", () => {
  it("allows real_time subscriber to request real_time data", () => {
    const result = checkEntitlements(
      realTimeSubscriber,
      equityInstrument,
      entitlements.real_time,
      "real_time",
      false,
    );
    expect(result).toEqual({ allowed: true, servedLatency: "real_time" });
  });

  it("denies delayed subscriber from receiving real_time data", () => {
    const result = checkEntitlements(
      delayedSubscriber,
      equityInstrument,
      entitlements.delayed_15min,
      "real_time",
      false,
    );
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("ENTITLEMENT_LATENCY_DENIED");
    }
  });

  it("allows end_of_day subscriber eod equity in EMEA", () => {
    const result = checkEntitlements(
      eodSubscriber,
      equityInstrument,
      entitlements.end_of_day,
      "eod",
      false,
    );
    expect(result).toEqual({ allowed: true, servedLatency: "eod" });
  });

  it("denies region outside scope", () => {
    const amerEodSubscriber = { ...eodSubscriber, region: "AMER" as const };
    const result = checkEntitlements(
      amerEodSubscriber,
      equityInstrument,
      entitlements.end_of_day,
      "eod",
      false,
    );
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("ENTITLEMENT_REGION_DENIED");
    }
  });

  it("denies asset class outside scope", () => {
    const result = checkEntitlements(
      eodSubscriber,
      fxInstrument,
      entitlements.end_of_day,
      "eod",
      false,
    );
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("ENTITLEMENT_ASSET_CLASS_DENIED");
    }
  });

  it("denies redistribution when not permitted", () => {
    const result = checkEntitlements(
      delayedSubscriber,
      equityInstrument,
      entitlements.delayed_15min,
      "delayed",
      true,
    );
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("ENTITLEMENT_REDISTRIBUTION_DENIED");
    }
  });
});
