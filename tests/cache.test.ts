import { describe, expect, it } from "vitest";
import { ResponseCache } from "../src/cache/index.js";
import type { AppConfig } from "../src/config.js";

const config: AppConfig = {
  databaseUrl: "postgresql://test",
  host: "0.0.0.0",
  port: 3000,
  cacheTtlMs: {
    real_time: 3_000,
    delayed: 60_000,
    eod: 3_600_000,
  },
  entitlementErrorCacheTtlMs: 30_000,
};

describe("ResponseCache", () => {
  it("stores and retrieves pricing responses by latency TTL key", () => {
    const cache = new ResponseCache(config);
    const parts = {
      subscriberId: "sub-1",
      tier: "real_time" as const,
      ticker: "AAPL",
      redistributionRequested: false,
      kind: "pricing" as const,
    };

    cache.setPricing(parts, { ticker: "AAPL" }, "real_time");
    expect(cache.getPricing(parts, "real_time", "real_time")).toEqual({ ticker: "AAPL" });
    expect(cache.getPricing(parts, "delayed", "real_time")).toBeUndefined();
  });

  it("does not serve cached data to a different subscriber tier", () => {
    const cache = new ResponseCache(config);
    const parts = {
      subscriberId: "sub-1",
      tier: "real_time" as const,
      ticker: "AAPL",
      redistributionRequested: false,
      kind: "pricing" as const,
    };

    cache.setPricing(parts, { ticker: "AAPL" }, "real_time");
    expect(cache.getPricing(parts, "real_time", "delayed_15min")).toBeUndefined();
  });
});
