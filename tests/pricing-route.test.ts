import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { pricingCache } from '../src/cache/ttl-cache.js';
import * as audit from '../src/audit/usage-audit.js';
import * as repo from '../src/db/market-data-repository.js';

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
  ticker: 'AAPL.O',
  name: 'Apple Inc',
  asset_class: 'equity' as const,
  exchange: 'NASDAQ',
  country: 'US',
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

const delayedPrice = {
  id: 'price-delayed-1',
  instrument_id: instrument.id,
  price: 195.5,
  currency: 'USD',
  price_type: 'delayed' as const,
  as_of_timestamp: '2026-07-02T23:04:01.013601+00:00',
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const realTimePrice = {
  id: 'price-rt-1',
  instrument_id: instrument.id,
  price: 195.75,
  currency: 'USD',
  price_type: 'real_time' as const,
  as_of_timestamp: '2026-07-02T23:04:01.013601+00:00',
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

describe('pricing route', () => {
  beforeEach(() => {
    pricingCache.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns entitled price and audits allowed access', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(realTimeEntitlement);
    vi.spyOn(repo, 'getPriceForInstrumentLatency').mockResolvedValue(realTimePrice);
    const auditSpy = vi.spyOn(audit, 'recordInstrumentPricingAccess').mockResolvedValue({
      id: 'audit-1',
      subscriber_id: realTimeSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrument_id: instrument.id,
      accessed_at: '2026-07-08T12:00:00+00:00',
      licensed_use: true,
    });

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': realTimeSubscriber.id },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      instrument: { ticker: 'AAPL.O' },
      price: { price_type: 'real_time', value: 195.75 },
      entitlement: { served_latency: 'real_time', requested_latency: 'real_time' },
      latency_downgraded: false,
    });
    expect(auditSpy).toHaveBeenCalledWith({
      subscriberId: realTimeSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrumentId: instrument.id,
      licensedUse: true,
    });
  });

  it('returns structured 403 and audits denied access', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(delayedSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(delayedEntitlement);
    const auditSpy = vi.spyOn(audit, 'recordInstrumentPricingAccess').mockResolvedValue({
      id: 'audit-2',
      subscriber_id: delayedSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrument_id: instrument.id,
      accessed_at: '2026-07-08T12:00:00+00:00',
      licensed_use: false,
    });

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': delayedSubscriber.id },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_LATENCY_DENIED' });
    expect(auditSpy).toHaveBeenCalledWith({
      subscriberId: delayedSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrumentId: instrument.id,
      licensedUse: false,
    });
  });

  it('fails closed when audit write fails for licensed response', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(realTimeEntitlement);
    vi.spyOn(repo, 'getPriceForInstrumentLatency').mockResolvedValue(realTimePrice);
    vi.spyOn(audit, 'recordInstrumentPricingAccess').mockRejectedValue(new Error('audit unavailable'));

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': realTimeSubscriber.id },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ error: 'AUDIT_WRITE_FAILED' });
  });

  it('returns explicit downgrade metadata and never real_time for delayed subscriber', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(delayedSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(delayedEntitlement);
    vi.spyOn(repo, 'getPriceForInstrumentLatency').mockResolvedValue(delayedPrice);
    vi.spyOn(audit, 'recordInstrumentPricingAccess').mockResolvedValue({
      id: 'audit-3',
      subscriber_id: delayedSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrument_id: instrument.id,
      accessed_at: '2026-07-08T12:00:00+00:00',
      licensed_use: false,
    });

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time&allow_downgrade=true',
      headers: { 'x-subscriber-id': delayedSubscriber.id },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.latency_downgraded).toBe(true);
    expect(body.entitlement.served_latency).toBe('delayed');
    expect(body.price.price_type).not.toBe('real_time');
    expect(body.downgrade_message).toBeTruthy();
  });

  it('does not leak cache across subscribers', async () => {
    vi.spyOn(repo, 'getSubscriber').mockImplementation(async (id) =>
      id === realTimeSubscriber.id ? realTimeSubscriber : delayedSubscriber,
    );
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockImplementation(async (tier) =>
      tier === 'real_time' ? realTimeEntitlement : delayedEntitlement,
    );
    vi.spyOn(repo, 'getPriceForInstrumentLatency').mockResolvedValue(realTimePrice);
    vi.spyOn(audit, 'recordInstrumentPricingAccess').mockResolvedValue({
      id: 'audit-4',
      subscriber_id: realTimeSubscriber.id,
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      instrument_id: instrument.id,
      accessed_at: '2026-07-08T12:00:00+00:00',
      licensed_use: true,
    });

    const app = await buildApp();
    const allowed = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': realTimeSubscriber.id },
    });
    expect(allowed.statusCode).toBe(200);

    const denied = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': delayedSubscriber.id },
    });
    expect(denied.statusCode).toBe(403);
  });
});
