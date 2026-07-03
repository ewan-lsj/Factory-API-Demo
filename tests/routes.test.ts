import type { Pool } from "pg";
import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { ResponseCache } from "../src/cache/index.js";
import type { AppConfig } from "../src/config.js";
import type { TemplateRunner } from "../src/db/templates.js";
import type {
  Entitlements,
  Instrument,
  PriceRow,
  Subscriber,
} from "../src/types.js";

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

const mockPool = {} as Pool;

const realTimeSubscriber: Subscriber = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Real Time Corp",
  tier: "real_time",
  region: "US",
  redistribution_allowed: false,
};

const delayedSubscriber: Subscriber = {
  id: "33333333-3333-3333-3333-333333333333",
  name: "Delayed Corp",
  tier: "delayed_15min",
  region: "US",
  redistribution_allowed: false,
};

const instrument: Instrument = {
  id: "22222222-2222-2222-2222-222222222222",
  ticker: "AAPL",
  name: "Apple Inc",
  asset_class: "equity",
  exchange: "NASDAQ",
  country: "US",
};

const fxInstrument: Instrument = {
  ...instrument,
  id: "44444444-4444-4444-4444-444444444444",
  ticker: "EURUSD",
  asset_class: "fx",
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

const realTimePrices: PriceRow[] = [
  {
    id: "55555555-5555-5555-5555-555555555555",
    instrument_id: instrument.id,
    price: "190.25",
    currency: "USD",
    price_type: "real_time",
    as_of_timestamp: "2026-07-03T12:00:00.000Z",
  },
];

const delayedPrices: PriceRow[] = [
  {
    ...realTimePrices[0],
    price_type: "delayed",
    price: "189.50",
  },
];

const auditCalls: Array<{
  subscriberId: string;
  endpoint: string;
  instrumentId: string | null;
  licensedUse: boolean;
}> = [];

function createMockRunner(options?: { auditShouldFail?: boolean }): TemplateRunner {
  return (async (_pool, template, params) => {
    switch (template) {
      case "get_subscriber":
        if (params[0] === realTimeSubscriber.id) return [realTimeSubscriber];
        if (params[0] === delayedSubscriber.id) return [delayedSubscriber];
        return [];
      case "get_instrument_by_ticker":
        if (params[0] === "AAPL") return [instrument];
        if (params[0] === "EURUSD") return [fxInstrument];
        return [];
      case "get_entitlements_by_tier":
        if (params[0] === "real_time") return [realTimeEntitlements];
        if (params[0] === "delayed_15min") return [delayedEntitlements];
        return [];
      case "get_prices_for_instrument":
        if (params[1] === "real_time") return realTimePrices;
        if (params[1] === "delayed") return delayedPrices;
        return [];
      case "list_instruments":
        return [instrument];
      case "insert_usage_audit":
        if (options?.auditShouldFail) {
          throw new Error("audit write failed");
        }
        auditCalls.push({
          subscriberId: params[0] as string,
          endpoint: params[1] as string,
          instrumentId: params[2] as string | null,
          licensedUse: params[3] as boolean,
        });
        return [];
      default:
        return [];
    }
  }) as TemplateRunner;
}

describe("pricing routes", () => {
  beforeEach(() => {
    auditCalls.length = 0;
  });

  it("returns entitled real_time prices and writes licensed audit row", async () => {
    const app = await buildApp({
      config,
      pool: mockPool,
      cache: new ResponseCache(config),
      runQuery: createMockRunner(),
    });

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": realTimeSubscriber.id },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.latency).toBe("real_time");
    expect(body.prices[0].price_type).toBe("real_time");
    expect(auditCalls).toContainEqual({
      subscriberId: realTimeSubscriber.id,
      endpoint: "/api/v1/pricing/instruments/AAPL/prices",
      instrumentId: instrument.id,
      licensedUse: true,
    });

    await app.close();
  });

  it("returns 403 and writes denied audit row for asset class denial", async () => {
    const app = await buildApp({
      config,
      pool: mockPool,
      cache: new ResponseCache(config),
      runQuery: createMockRunner(),
    });

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/EURUSD/prices?latency=delayed",
      headers: { "x-subscriber-id": delayedSubscriber.id },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe("ENTITLEMENT_ASSET_CLASS_DENIED");
    expect(auditCalls).toContainEqual({
      subscriberId: delayedSubscriber.id,
      endpoint: "/api/v1/pricing/instruments/EURUSD/prices",
      instrumentId: fxInstrument.id,
      licensedUse: false,
    });

    await app.close();
  });

  it("downgrades real_time request for delayed subscriber without returning real_time data", async () => {
    const app = await buildApp({
      config,
      pool: mockPool,
      cache: new ResponseCache(config),
      runQuery: createMockRunner(),
    });

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": delayedSubscriber.id },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.latency).toBe("delayed");
    expect(body.downgrade?.served).toBe("delayed");
    expect(body.prices.every((row: { price_type: string }) => row.price_type !== "real_time")).toBe(
      true
    );

    await app.close();
  });

  it("fails closed when audit write fails for licensed access", async () => {
    const app = await buildApp({
      config,
      pool: mockPool,
      cache: new ResponseCache(config),
      runQuery: createMockRunner({ auditShouldFail: true }),
    });

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": realTimeSubscriber.id },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json().error).toBe("AUDIT_WRITE_FAILED");

    await app.close();
  });
});

describe("no raw SQL in route handlers", () => {
  it("passes static scan", async () => {
    const { execSync } = await import("node:child_process");
    expect(() => execSync("npm run lint:no-raw-sql", { stdio: "pipe" })).not.toThrow();
  });
});
