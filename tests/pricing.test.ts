import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { buildApp } from "../src/app.js";
import type {
  Entitlements,
  Instrument,
  PriceRow,
  Subscriber,
} from "../src/types.js";

vi.mock("../src/lib/data-access.js", () => ({
  loadSubscriber: vi.fn(),
  loadInstrumentByTicker: vi.fn(),
  loadEntitlements: vi.fn(),
  fetchInstrumentPrice: vi.fn(),
}));

vi.mock("../src/lib/audit.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/lib/audit.js")>();
  return {
    ...original,
    auditOrFail: vi.fn(),
    auditDeniedAccess: vi.fn(),
    writeUsageAuditLog: vi.fn(),
  };
});

import {
  loadSubscriber,
  loadInstrumentByTicker,
  loadEntitlements,
  fetchInstrumentPrice,
} from "../src/lib/data-access.js";
import {
  auditOrFail,
  auditDeniedAccess,
  AuditWriteError,
} from "../src/lib/audit.js";
import { responseCache } from "../src/lib/cache.js";

const mockLoadSubscriber = vi.mocked(loadSubscriber);
const mockLoadInstrument = vi.mocked(loadInstrumentByTicker);
const mockLoadEntitlements = vi.mocked(loadEntitlements);
const mockFetchPrice = vi.mocked(fetchInstrumentPrice);
const mockAuditOrFail = vi.mocked(auditOrFail);
const mockAuditDenied = vi.mocked(auditDeniedAccess);

const SUBSCRIBER_ID = "550e8400-e29b-41d4-a716-446655440001";
const INSTRUMENT_ID = "550e8400-e29b-41d4-a716-446655440002";

const realTimeSubscriber: Subscriber = {
  id: SUBSCRIBER_ID,
  name: "Real Time Corp",
  tier: "real_time",
  region: "EMEA",
  redistribution_allowed: true,
};

const delayedSubscriber: Subscriber = {
  id: SUBSCRIBER_ID,
  name: "Delayed Corp",
  tier: "delayed_15min",
  region: "EMEA",
  redistribution_allowed: false,
};

const instrument: Instrument = {
  id: INSTRUMENT_ID,
  ticker: "AAPL",
  name: "Apple Inc.",
  asset_class: "equity",
  exchange: "NASDAQ",
  country: "US",
};

const realTimeEntitlements: Entitlements = {
  subscriber_tier: "real_time",
  asset_class_scope: ["equity", "fixed_income", "fx", "index"],
  latency_scope: ["real_time", "delayed", "eod"],
  region_scope: ["EMEA", "AMER"],
  redistribution_scope: true,
};

const delayedEntitlements: Entitlements = {
  subscriber_tier: "delayed_15min",
  asset_class_scope: ["equity", "fixed_income", "fx", "index"],
  latency_scope: ["delayed", "eod"],
  region_scope: ["EMEA", "AMER"],
  redistribution_scope: false,
};

const realTimePrice: PriceRow = {
  id: "price-1",
  price: 189.5,
  currency: "USD",
  price_type: "real_time",
  as_of_timestamp: "2026-07-03T08:00:00Z",
  instrument_id: INSTRUMENT_ID,
  ticker: "AAPL",
  name: "Apple Inc.",
  asset_class: "equity",
  exchange: "NASDAQ",
  country: "US",
};

const delayedPrice: PriceRow = {
  ...realTimePrice,
  id: "price-2",
  price: 189.25,
  price_type: "delayed",
  as_of_timestamp: "2026-07-03T07:45:00Z",
};

describe("GET /api/v1/pricing/instruments/:ticker/prices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    responseCache.clear();
    mockAuditOrFail.mockResolvedValue(undefined);
    mockAuditDenied.mockResolvedValue(undefined);
  });

  afterEach(() => {
    responseCache.clear();
  });

  it("returns real_time price for entitled subscriber", async () => {
    mockLoadSubscriber.mockResolvedValue(realTimeSubscriber);
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue(realTimeEntitlements);
    mockFetchPrice.mockResolvedValue(realTimePrice);

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.price_type).toBe("real_time");
    expect(body.effective_latency).toBe("real_time");
    expect(body.downgraded).toBe(false);
    expect(mockAuditOrFail).toHaveBeenCalledWith({
      subscriberId: SUBSCRIBER_ID,
      endpoint: "/api/v1/pricing/instruments/AAPL/prices",
      instrumentId: INSTRUMENT_ID,
      licensedUse: true,
    });
    await app.close();
  });

  it("downgrades real_time to delayed for delayed subscriber", async () => {
    mockLoadSubscriber.mockResolvedValue(delayedSubscriber);
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue(delayedEntitlements);
    mockFetchPrice.mockResolvedValue(delayedPrice);

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.price_type).toBe("delayed");
    expect(body.effective_latency).toBe("delayed");
    expect(body.downgraded).toBe(true);
    expect(body.downgrade_message).toBeDefined();
    expect(body.price_type).not.toBe("real_time");
    expect(mockAuditOrFail).toHaveBeenCalledWith(
      expect.objectContaining({ licensedUse: true }),
    );
    await app.close();
  });

  it("never returns real_time data to delayed subscriber even if fetch would return it", async () => {
    mockLoadSubscriber.mockResolvedValue(delayedSubscriber);
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue(delayedEntitlements);
    mockFetchPrice.mockResolvedValue(delayedPrice);

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=delayed",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.price_type).not.toBe("real_time");
    await app.close();
  });

  it("returns 403 ENTITLEMENT_ASSET_CLASS_DENIED and writes audit", async () => {
    mockLoadSubscriber.mockResolvedValue(realTimeSubscriber);
    mockLoadInstrument.mockResolvedValue({
      ...instrument,
      asset_class: "fx",
    });
    mockLoadEntitlements.mockResolvedValue({
      ...realTimeEntitlements,
      asset_class_scope: ["equity"],
    });

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe("ENTITLEMENT_ASSET_CLASS_DENIED");
    expect(mockAuditDenied).toHaveBeenCalledWith({
      subscriberId: SUBSCRIBER_ID,
      endpoint: "/api/v1/pricing/instruments/AAPL/prices",
      instrumentId: INSTRUMENT_ID,
      licensedUse: false,
    });
    expect(mockAuditOrFail).not.toHaveBeenCalled();
    await app.close();
  });

  it("returns 403 ENTITLEMENT_REGION_DENIED and writes audit", async () => {
    mockLoadSubscriber.mockResolvedValue({
      ...realTimeSubscriber,
      region: "APAC",
    });
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue(realTimeEntitlements);

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe("ENTITLEMENT_REGION_DENIED");
    expect(mockAuditDenied).toHaveBeenCalledWith(
      expect.objectContaining({ licensedUse: false }),
    );
    await app.close();
  });

  it("returns 403 ENTITLEMENT_REDISTRIBUTION_DENIED and writes audit", async () => {
    mockLoadSubscriber.mockResolvedValue(delayedSubscriber);
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue(delayedEntitlements);

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?redistribute=true",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe("ENTITLEMENT_REDISTRIBUTION_DENIED");
    expect(mockAuditDenied).toHaveBeenCalledWith(
      expect.objectContaining({ licensedUse: false }),
    );
    await app.close();
  });

  it("returns 403 ENTITLEMENT_LATENCY_DENIED when no latency entitled", async () => {
    mockLoadSubscriber.mockResolvedValue(delayedSubscriber);
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue({
      ...delayedEntitlements,
      latency_scope: [],
    });

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error).toBe("ENTITLEMENT_LATENCY_DENIED");
    expect(mockAuditDenied).toHaveBeenCalledWith(
      expect.objectContaining({ licensedUse: false }),
    );
    await app.close();
  });

  it("fail-closed: returns 503 when audit write fails on licensed response", async () => {
    mockLoadSubscriber.mockResolvedValue(realTimeSubscriber);
    mockLoadInstrument.mockResolvedValue(instrument);
    mockLoadEntitlements.mockResolvedValue(realTimeEntitlements);
    mockFetchPrice.mockResolvedValue(realTimePrice);
    mockAuditOrFail.mockRejectedValue(
      new AuditWriteError("Failed to write usage audit log entry"),
    );

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices?latency=real_time",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json().error).toBe("AUDIT_WRITE_FAILED");
    await app.close();
  });

  it("returns 401 when x-subscriber-id header is missing", async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL/prices",
    });

    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it("returns 404 when instrument not found", async () => {
    mockLoadSubscriber.mockResolvedValue(realTimeSubscriber);
    mockLoadInstrument.mockResolvedValue(null);

    const app = await buildApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/UNKNOWN/prices",
      headers: { "x-subscriber-id": SUBSCRIBER_ID },
    });

    expect(response.statusCode).toBe(404);
    await app.close();
  });
});

describe("pricing handler has no raw SQL", () => {
  it("pricing route source does not contain SQL keywords", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const source = readFileSync(
      join(process.cwd(), "src/routes/pricing.ts"),
      "utf-8",
    );
    expect(source).not.toMatch(/\bSELECT\b/i);
    expect(source).not.toMatch(/\bINSERT\b/i);
    expect(source).not.toMatch(/\bFROM\b\s+\w+/i);
  });
});
