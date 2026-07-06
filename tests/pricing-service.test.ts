import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pricingCache } from "../src/modules/cache.js";
import { PricingService } from "../src/services/pricing-service.js";
import type {
  Entitlement,
  Instrument,
  Price,
  Subscriber,
} from "../src/types.js";

const subscriber: Subscriber = {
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

const instrument: Instrument = {
  id: "00000000-0000-0000-0000-000000000204",
  ticker: "AAPL.O",
  name: "Apple Inc",
  asset_class: "equity",
  exchange: "XNAS",
  country: "US",
};

const entitlement: Entitlement = {
  subscriber_tier: "real_time",
  asset_class_scope: ["equity", "fixed_income", "fx", "index"],
  latency_scope: ["real_time", "delayed", "eod"],
  region_scope: ["AMER", "EMEA", "APAC"],
  redistribution_scope: true,
};

const delayedEntitlement: Entitlement = {
  subscriber_tier: "delayed_15min",
  asset_class_scope: ["equity", "fixed_income", "fx"],
  latency_scope: ["delayed", "eod"],
  region_scope: ["AMER", "EMEA"],
  redistribution_scope: false,
};

const price: Price = {
  id: "price-1",
  instrument_id: instrument.id,
  price: 198.5,
  currency: "USD",
  price_type: "real_time",
  as_of_timestamp: "2026-07-06T10:00:00.000Z",
};

function createMocks(overrides?: {
  auditFails?: boolean;
}) {
  const repo = {
    getSubscriberById: vi.fn(),
    getInstrumentByTicker: vi.fn(),
    getEntitlementByTier: vi.fn(),
    getInstrumentPrice: vi.fn(),
    countAuditRows: vi.fn(),
  };

  const audit = {
    writeAudit: overrides?.auditFails
      ? vi.fn().mockRejectedValue(new Error("audit down"))
      : vi.fn().mockResolvedValue(undefined),
  };

  const service = new PricingService(repo as never, audit as never);
  return { repo, audit, service };
}

describe("PricingService", () => {
  beforeEach(() => {
    pricingCache.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns allowed pricing response and audits licensed use", async () => {
    const { repo, audit, service } = createMocks();
    repo.getSubscriberById.mockResolvedValue(subscriber);
    repo.getInstrumentByTicker.mockResolvedValue(instrument);
    repo.getEntitlementByTier.mockResolvedValue(entitlement);
    repo.getInstrumentPrice.mockResolvedValue(price);

    const outcome = await service.getInstrumentPrice({
      subscriberId: subscriber.id,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    expect(outcome.status).toBe(200);
    if (outcome.status === 200) {
      expect(outcome.body.data.price.latency).toBe("real_time");
      expect(outcome.body.entitlement.licensed_use).toBe(true);
      expect(outcome.body.meta.cache_hit).toBe(false);
    }
    expect(audit.writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        subscriberId: subscriber.id,
        instrumentId: instrument.id,
        licensedUse: true,
      }),
    );
  });

  it("returns 403 and audits denied access for latency denial", async () => {
    const { repo, audit, service } = createMocks();
    repo.getSubscriberById.mockResolvedValue(delayedSubscriber);
    repo.getInstrumentByTicker.mockResolvedValue(instrument);
    repo.getEntitlementByTier.mockResolvedValue(delayedEntitlement);

    const outcome = await service.getInstrumentPrice({
      subscriberId: delayedSubscriber.id,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    expect(outcome.status).toBe(403);
    if (outcome.status === 403) {
      expect(outcome.body.error.code).toBe("ENTITLEMENT_LATENCY_DENIED");
    }
    expect(audit.writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        subscriberId: delayedSubscriber.id,
        licensedUse: false,
      }),
    );
    expect(repo.getInstrumentPrice).not.toHaveBeenCalled();
  });

  it("does not return licensed data when audit write fails", async () => {
    const { repo, audit, service } = createMocks({ auditFails: true });
    repo.getSubscriberById.mockResolvedValue(subscriber);
    repo.getInstrumentByTicker.mockResolvedValue(instrument);
    repo.getEntitlementByTier.mockResolvedValue(entitlement);
    repo.getInstrumentPrice.mockResolvedValue(price);

    const outcome = await service.getInstrumentPrice({
      subscriberId: subscriber.id,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    expect(outcome.status).toBe(500);
    if (outcome.status === 500) {
      expect(outcome.body.error.code).toBe("AUDIT_WRITE_FAILED");
    }
    expect(audit.writeAudit).toHaveBeenCalled();
  });

  it("writes audit on cached response and marks cache_hit", async () => {
    const { repo, audit, service } = createMocks();
    repo.getSubscriberById.mockResolvedValue(subscriber);
    repo.getInstrumentByTicker.mockResolvedValue(instrument);
    repo.getEntitlementByTier.mockResolvedValue(entitlement);
    repo.getInstrumentPrice.mockResolvedValue(price);

    await service.getInstrumentPrice({
      subscriberId: subscriber.id,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    audit.writeAudit.mockClear();
    repo.getInstrumentPrice.mockClear();

    const cached = await service.getInstrumentPrice({
      subscriberId: subscriber.id,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    expect(cached.status).toBe(200);
    if (cached.status === 200) {
      expect(cached.body.meta.cache_hit).toBe(true);
    }
    expect(audit.writeAudit).toHaveBeenCalledTimes(1);
    expect(repo.getInstrumentPrice).not.toHaveBeenCalled();
  });
});
