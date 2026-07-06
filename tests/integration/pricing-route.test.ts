import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.js';
import { pricingCache } from '../../src/services/cache.js';
import * as auditRepo from '../../src/repositories/audit.js';
import * as entitlementsRepo from '../../src/repositories/entitlements.js';
import * as instrumentsRepo from '../../src/repositories/instruments.js';
import * as pricesRepo from '../../src/repositories/prices.js';
import * as subscribersRepo from '../../src/repositories/subscribers.js';

const realTimeSubscriber = {
  id: '00000000-0000-0000-0000-000000000101',
  name: 'Global Quant Feeds',
  tier: 'real_time' as const,
  region: 'AMER' as const,
  redistribution_allowed: true,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const delayedSubscriber = {
  id: '00000000-0000-0000-0000-000000000105',
  name: 'NorthStar Analytics',
  tier: 'delayed_15min' as const,
  region: 'AMER' as const,
  redistribution_allowed: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const instrument = {
  id: '00000000-0000-0000-0000-000000000201',
  ticker: 'VOD.L',
  name: 'Vodafone Group PLC',
  asset_class: 'equity' as const,
  exchange: 'XLON',
  country: 'GB',
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const realTimeEntitlement = {
  subscriber_tier: 'real_time' as const,
  asset_class_scope: ['equity', 'fixed_income', 'fx', 'index'] as const,
  latency_scope: ['real_time', 'delayed', 'eod'] as const,
  region_scope: ['AMER', 'EMEA', 'APAC'] as const,
  redistribution_scope: true,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const delayedEntitlement = {
  subscriber_tier: 'delayed_15min' as const,
  asset_class_scope: ['equity', 'fixed_income', 'fx'] as const,
  latency_scope: ['delayed', 'eod'] as const,
  region_scope: ['AMER', 'EMEA'] as const,
  redistribution_scope: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const price = {
  id: '0fb9e6d8-d595-4a33-a157-726491f685c0',
  instrument_id: instrument.id,
  price: 0.743855,
  currency: 'GBP',
  price_type: 'real_time' as const,
  as_of_timestamp: '2026-07-02T23:04:01.013601+00:00',
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

describe('pricing route integration', () => {
  beforeEach(() => {
    pricingCache.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns entitled price and audits allowed access', async () => {
    vi.spyOn(subscribersRepo, 'findSubscriberById').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(instrumentsRepo, 'findInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(entitlementsRepo, 'findEntitlementByTier').mockResolvedValue(realTimeEntitlement);
    vi.spyOn(pricesRepo, 'findPriceByInstrumentAndType').mockResolvedValue(price);
    const auditSpy = vi.spyOn(auditRepo, 'insertUsageAuditLog').mockResolvedValue({
      id: 'audit-1',
      subscriber_id: realTimeSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/VOD.L/prices',
      instrument_id: instrument.id,
      accessed_at: '2026-07-06T13:00:00+00:00',
      licensed_use: true,
    });

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/VOD.L/prices?price_type=real_time',
      headers: { 'x-subscriber-id': realTimeSubscriber.id },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      ticker: 'VOD.L',
      price_type: 'real_time',
      price: 0.743855,
    });
    expect(auditSpy).toHaveBeenCalledWith({
      subscriberId: realTimeSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/VOD.L/prices',
      instrumentId: instrument.id,
      licensedUse: true,
    });
  });

  it('returns structured 403 and audits denied access', async () => {
    vi.spyOn(subscribersRepo, 'findSubscriberById').mockResolvedValue(delayedSubscriber);
    vi.spyOn(instrumentsRepo, 'findInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(entitlementsRepo, 'findEntitlementByTier').mockResolvedValue(delayedEntitlement);
    const auditSpy = vi.spyOn(auditRepo, 'insertUsageAuditLog').mockResolvedValue({
      id: 'audit-2',
      subscriber_id: delayedSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/VOD.L/prices',
      instrument_id: instrument.id,
      accessed_at: '2026-07-06T13:00:00+00:00',
      licensed_use: false,
    });

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/VOD.L/prices?price_type=real_time',
      headers: { 'x-subscriber-id': delayedSubscriber.id },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({
      error: 'ENTITLEMENT_LATENCY_DENIED',
      message: "Subscriber tier 'delayed_15min' is not entitled to latency 'real_time'.",
    });
    expect(auditSpy).toHaveBeenCalledWith({
      subscriberId: delayedSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/VOD.L/prices',
      instrumentId: instrument.id,
      licensedUse: false,
    });
  });

  it('fails closed when audit write fails for licensed response', async () => {
    vi.spyOn(subscribersRepo, 'findSubscriberById').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(instrumentsRepo, 'findInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(entitlementsRepo, 'findEntitlementByTier').mockResolvedValue(realTimeEntitlement);
    vi.spyOn(pricesRepo, 'findPriceByInstrumentAndType').mockResolvedValue(price);
    vi.spyOn(auditRepo, 'insertUsageAuditLog').mockRejectedValue(new Error('audit unavailable'));

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/VOD.L/prices?price_type=real_time',
      headers: { 'x-subscriber-id': realTimeSubscriber.id },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: 'AUDIT_WRITE_FAILED',
      message: 'Licensed pricing data cannot be returned because audit logging failed.',
    });
  });
});
