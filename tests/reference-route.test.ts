import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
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

const apacDelayedSubscriber = {
  id: '00000000-0000-0000-0000-000000000107',
  name: 'Kyoto Research Terminal',
  tier: 'delayed_15min' as const,
  region: 'APAC' as const,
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

const indexInstrument = {
  id: '00000000-0000-0000-0000-000000000220',
  ticker: 'DAX',
  name: 'DAX Index',
  asset_class: 'index' as const,
  exchange: 'XETR',
  country: 'DE',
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

describe('reference route', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns entitled reference data via subscriber_id query param', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(realTimeEntitlement);

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/reference/instruments/AAPL.O?subscriber_id=${realTimeSubscriber.id}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      instrument: { ticker: 'AAPL.O', asset_class: 'equity' },
      entitlement: { subscriber_id: realTimeSubscriber.id, subscriber_tier: 'real_time' },
    });
  });

  it('returns structured 403 for region denial', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(apacDelayedSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(delayedEntitlement);

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/reference/instruments/AAPL.O?subscriber_id=${apacDelayedSubscriber.id}`,
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_REGION_DENIED' });
  });

  it('returns structured 403 for asset class denial', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(delayedSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(indexInstrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(delayedEntitlement);

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/reference/instruments/DAX?subscriber_id=${delayedSubscriber.id}`,
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_ASSET_CLASS_DENIED' });
  });

  it('returns structured 403 for redistribution denial', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(instrument);
    vi.spyOn(repo, 'getEntitlementByTier').mockResolvedValue(delayedEntitlement);

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/reference/instruments/AAPL.O?subscriber_id=${realTimeSubscriber.id}&redistribution=true`,
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_REDISTRIBUTION_DENIED' });
  });

  it('returns 404 for missing subscriber', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(null);

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/reference/instruments/AAPL.O?subscriber_id=00000000-0000-0000-0000-000000000999',
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: 'SUBSCRIBER_NOT_FOUND' });
  });

  it('returns 404 for missing instrument', async () => {
    vi.spyOn(repo, 'getSubscriber').mockResolvedValue(realTimeSubscriber);
    vi.spyOn(repo, 'getInstrumentByTicker').mockResolvedValue(null);

    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/reference/instruments/UNKNOWN?subscriber_id=${realTimeSubscriber.id}`,
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: 'INSTRUMENT_NOT_FOUND' });
  });
});
