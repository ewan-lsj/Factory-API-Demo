import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import {
  buildCacheKey,
  cacheTtlForLatency,
  ENTITLEMENT_ERROR_CACHE_TTL_MS,
  ResponseCache,
} from "../src/cache.js";
import { evaluateEntitlements } from "../src/entitlements.js";
import { PricingService } from "../src/pricingService.js";
import type {
  EntitlementPolicy,
  Instrument,
  InstrumentPrice,
  PricingResult,
  QueryExecutor,
  Subscriber,
} from "../src/types.js";

const REALTIME_SUBSCRIBER: Subscriber = {
  id: "00000000-0000-0000-0000-000000000101",
  name: "Global Quant Feeds",
  tier: "real_time",
  region: "AMER",
  redistribution_allowed: true,
};

const DELAYED_SUBSCRIBER: Subscriber = {
  id: "00000000-0000-0000-0000-000000000105",
  name: "NorthStar Analytics",
  tier: "delayed_15min",
  region: "AMER",
  redistribution_allowed: false,
};

const EOD_SUBSCRIBER: Subscriber = {
  id: "00000000-0000-0000-0000-000000000112",
  name: "EOD Subscriber",
  tier: "end_of_day",
  region: "EMEA",
  redistribution_allowed: false,
};

const EQUITY_INSTRUMENT: Instrument = {
  id: "00000000-0000-0000-0000-000000000201",
  ticker: "VOD.L",
  name: "Vodafone",
  asset_class: "equity",
  exchange: "LSE",
  country: "GB",
};

const FX_INSTRUMENT: Instrument = {
  id: "00000000-0000-0000-0000-000000000301",
  ticker: "GBPUSD",
  name: "GBP/USD",
  asset_class: "fx",
  exchange: "FX",
  country: "GB",
};

const REALTIME_POLICY: EntitlementPolicy = {
  subscriber_tier: "real_time",
  asset_class_scope: ["equity", "fixed_income", "fx", "index"],
  latency_scope: ["real_time", "delayed", "eod"],
  region_scope: ["AMER", "EMEA", "APAC"],
  redistribution_scope: true,
};

const DELAYED_POLICY: EntitlementPolicy = {
  subscriber_tier: "delayed_15min",
  asset_class_scope: ["equity", "fixed_income", "fx"],
  latency_scope: ["delayed", "eod"],
  region_scope: ["AMER", "EMEA"],
  redistribution_scope: false,
};

const EOD_POLICY: EntitlementPolicy = {
  subscriber_tier: "end_of_day",
  asset_class_scope: ["equity"],
  latency_scope: ["eod"],
  region_scope: ["EMEA"],
  redistribution_scope: false,
};

function createMockExecutor(overrides?: {
  prices?: Record<string, Partial<Record<InstrumentPrice["price_type"], InstrumentPrice>>>;
  auditShouldFail?: boolean;
}): { executor: QueryExecutor; auditCalls: Array<{ licensedUse: boolean; instrumentId: string | null }> } {
  const auditCalls: Array<{ licensedUse: boolean; instrumentId: string | null }> = [];
  const prices = overrides?.prices ?? {
    "VOD.L": {
      delayed: {
        instrument_id: EQUITY_INSTRUMENT.id,
        ticker: "VOD.L",
        instrument_name: "Vodafone",
        asset_class: "equity",
        exchange: "LSE",
        country: "GB",
        price: "0.741258",
        currency: "GBP",
        price_type: "delayed",
        as_of_timestamp: "2026-07-03T08:00:00.000Z",
      },
      eod: {
        instrument_id: EQUITY_INSTRUMENT.id,
        ticker: "VOD.L",
        instrument_name: "Vodafone",
        asset_class: "equity",
        exchange: "LSE",
        country: "GB",
        price: "0.732725",
        currency: "GBP",
        price_type: "eod",
        as_of_timestamp: "2026-07-03T07:00:00.000Z",
      },
    },
    GBPUSD: {
      eod: {
        instrument_id: FX_INSTRUMENT.id,
        ticker: "GBPUSD",
        instrument_name: "GBP/USD",
        asset_class: "fx",
        exchange: "FX",
        country: "GB",
        price: "1.270000",
        currency: "USD",
        price_type: "eod",
        as_of_timestamp: "2026-07-03T07:00:00.000Z",
      },
    },
  };

  const executor = {
    async query(templateName: string, params: unknown[]) {
      if (templateName === "get-subscriber-by-id") {
        const id = params[0];
        if (id === REALTIME_SUBSCRIBER.id) return [REALTIME_SUBSCRIBER];
        if (id === DELAYED_SUBSCRIBER.id) return [DELAYED_SUBSCRIBER];
        if (id === EOD_SUBSCRIBER.id) return [EOD_SUBSCRIBER];
        return [];
      }

      if (templateName === "get-instrument-by-ticker") {
        const ticker = params[0];
        if (ticker === "VOD.L") return [EQUITY_INSTRUMENT];
        if (ticker === "GBPUSD") return [FX_INSTRUMENT];
        return [];
      }

      if (templateName === "get-entitlements-by-tier") {
        const tier = params[0];
        if (tier === "real_time") return [REALTIME_POLICY];
        if (tier === "delayed_15min") return [DELAYED_POLICY];
        if (tier === "end_of_day") return [EOD_POLICY];
        return [];
      }

      if (templateName === "get-instrument-price") {
        const ticker = params[0] as string;
        const priceType = params[1] as InstrumentPrice["price_type"];
        const instrumentPrices = prices[ticker];
        const price = instrumentPrices?.[priceType];
        return price ? [price] : [];
      }

      if (templateName === "insert-usage-audit-log") {
        if (overrides?.auditShouldFail) {
          throw new Error("audit write failed");
        }

        auditCalls.push({
          licensedUse: params[3] as boolean,
          instrumentId: params[2] as string | null,
        });

        return [
          {
            id: "audit-id",
            subscriber_id: params[0],
            endpoint: params[1],
            instrument_id: params[2],
            accessed_at: new Date().toISOString(),
            licensed_use: params[3],
          },
        ];
      }

      throw new Error(`Unexpected template: ${templateName}`);
    },
  } as QueryExecutor;

  return { executor, auditCalls };
}

describe("evaluateEntitlements", () => {
  it("denies redistribution when subscriber is not licensed to redistribute", () => {
    const result = evaluateEntitlements(
      {
        subscriberId: DELAYED_SUBSCRIBER.id,
        ticker: "VOD.L",
        requestedLatency: "delayed",
        redistributionIntent: true,
      },
      DELAYED_SUBSCRIBER,
      EQUITY_INSTRUMENT,
      DELAYED_POLICY,
    );

    expect(result).toEqual({
      status: 403,
      error: "ENTITLEMENT_REDISTRIBUTION_DENIED",
      message: "Subscriber is not entitled to redistribute this pricing data.",
    });
  });

  it("downgrades real_time requests for delayed subscribers", () => {
    const result = evaluateEntitlements(
      {
        subscriberId: DELAYED_SUBSCRIBER.id,
        ticker: "VOD.L",
        requestedLatency: "real_time",
        redistributionIntent: false,
      },
      DELAYED_SUBSCRIBER,
      EQUITY_INSTRUMENT,
      DELAYED_POLICY,
    );

    expect(result).toEqual({
      effectiveLatency: "delayed",
      latencyDowngrade: {
        requestedLatency: "real_time",
        effectiveLatency: "delayed",
        downgradeMessage:
          "Requested real-time latency is not entitled; returning delayed data instead.",
      },
    });
  });
});

describe("PricingService", () => {
  it("returns entitled delayed pricing and audits licensed access", async () => {
    const { executor, auditCalls } = createMockExecutor();
    const service = new PricingService({ executor });

    const result = await service.getInstrumentPrice({
      subscriberId: DELAYED_SUBSCRIBER.id,
      ticker: "VOD.L",
      requestedLatency: "delayed",
      redistributionIntent: false,
    });

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.data.price_type).toBe("delayed");
    }
    expect(auditCalls).toEqual([
      { licensedUse: true, instrumentId: EQUITY_INSTRUMENT.id },
    ]);
  });

  it("returns structured entitlement errors and audits denied access", async () => {
    const { executor, auditCalls } = createMockExecutor();
    const service = new PricingService({ executor });

    const result = await service.getInstrumentPrice({
      subscriberId: EOD_SUBSCRIBER.id,
      ticker: "GBPUSD",
      requestedLatency: "eod",
      redistributionIntent: false,
    });

    expect(result).toEqual({
      status: 403,
      error: "ENTITLEMENT_ASSET_CLASS_DENIED",
      message: "Subscriber tier end_of_day is not entitled to asset class fx.",
    });
    expect(auditCalls).toEqual([
      { licensedUse: false, instrumentId: FX_INSTRUMENT.id },
    ]);
  });

  it("never returns real_time data to delayed subscribers", async () => {
    const { executor } = createMockExecutor({
      prices: {
        "VOD.L": {
          real_time: {
            instrument_id: EQUITY_INSTRUMENT.id,
            ticker: "VOD.L",
            instrument_name: "Vodafone",
            asset_class: "equity",
            exchange: "LSE",
            country: "GB",
            price: "0.743855",
            currency: "GBP",
            price_type: "real_time",
            as_of_timestamp: "2026-07-03T08:00:00.000Z",
          },
          delayed: {
            instrument_id: EQUITY_INSTRUMENT.id,
            ticker: "VOD.L",
            instrument_name: "Vodafone",
            asset_class: "equity",
            exchange: "LSE",
            country: "GB",
            price: "0.741258",
            currency: "GBP",
            price_type: "delayed",
            as_of_timestamp: "2026-07-03T08:00:00.000Z",
          },
        },
      },
    });
    const service = new PricingService({ executor });

    const result = await service.getInstrumentPrice({
      subscriberId: DELAYED_SUBSCRIBER.id,
      ticker: "VOD.L",
      requestedLatency: "real_time",
      redistributionIntent: false,
    });

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.data.price_type).toBe("delayed");
      expect(result.latencyDowngrade?.effectiveLatency).toBe("delayed");
    }
  });

  it("fails closed when audit logging fails for entitled access", async () => {
    const { executor } = createMockExecutor({ auditShouldFail: true });
    const service = new PricingService({ executor });

    const result = await service.getInstrumentPrice({
      subscriberId: DELAYED_SUBSCRIBER.id,
      ticker: "VOD.L",
      requestedLatency: "delayed",
      redistributionIntent: false,
    });

    expect(result.status).toBe(403);
    if (result.status === 403) {
      expect(result.message).toContain("could not be audited");
    }
  });

  it("scopes cache entries by subscriber and latency", async () => {
    const { executor } = createMockExecutor();
    let currentTime = 1_000;
    const cache = new ResponseCache<PricingResult>(() => currentTime);
    const service = new PricingService({ executor, cache });

    const request = {
      subscriberId: DELAYED_SUBSCRIBER.id,
      ticker: "VOD.L",
      requestedLatency: "delayed" as const,
      redistributionIntent: false,
    };

    await service.getInstrumentPrice(request);
    const cacheKey = buildCacheKey({
      subscriberId: request.subscriberId,
      ticker: request.ticker,
      requestedLatency: request.requestedLatency,
      effectiveLatency: "delayed",
      redistributionIntent: false,
      outcome: "success",
    });

    expect(cache.get(cacheKey)).toBeDefined();
    expect(cacheTtlForLatency("delayed")).toBe(60_000);
    expect(ENTITLEMENT_ERROR_CACHE_TTL_MS).toBe(30_000);

    currentTime += 30_000;
    expect(cache.get(cacheKey)).toBeDefined();

    currentTime += 31_000;
    expect(cache.get(cacheKey)).toBeUndefined();
  });
});

describe("pricing route", () => {
  it("returns 403 entitlement payload over HTTP", async () => {
    const { executor } = createMockExecutor();
    const app = createApp(new PricingService({ executor }));

    const response = await app.request(
      "http://localhost/api/v1/pricing/instruments/GBPUSD/prices?latency=eod",
      {
        headers: {
          "X-Subscriber-Id": EOD_SUBSCRIBER.id,
        },
      },
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "ENTITLEMENT_ASSET_CLASS_DENIED",
      message: "Subscriber tier end_of_day is not entitled to asset class fx.",
    });
  });

  it("does not embed raw SQL in the pricing route handler", () => {
    const routeSource = readFileSync(
      path.join(process.cwd(), "src/routes/pricing.ts"),
      "utf8",
    );

    expect(routeSource).not.toMatch(/\bSELECT\b/i);
    expect(routeSource).not.toMatch(/\bINSERT\b/i);
    expect(routeSource).not.toMatch(/\bFROM\b\s+\w+/i);
  });
});

describe("sql templates", () => {
  it("loads named SQL templates for pricing and audit writes", async () => {
    const { executor } = createMockExecutor();
    const auditWriter = vi.fn().mockResolvedValue(undefined);
    const service = new PricingService({
      executor,
      auditWriter,
    });

    await service.getInstrumentPrice({
      subscriberId: REALTIME_SUBSCRIBER.id,
      ticker: "VOD.L",
      requestedLatency: "delayed",
      redistributionIntent: false,
    });

    expect(auditWriter).toHaveBeenCalledWith(
      REALTIME_SUBSCRIBER.id,
      "/api/v1/pricing/instruments/VOD.L/prices",
      EQUITY_INSTRUMENT.id,
      true,
    );
  });
});
