import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { countUsageAuditLog } from '../../src/db/market-data-repository.js';

const REAL_TIME_SUBSCRIBER = '00000000-0000-0000-0000-000000000101';
const DELAYED_SUBSCRIBER = '00000000-0000-0000-0000-000000000105';
const APAC_DELAYED_SUBSCRIBER = '00000000-0000-0000-0000-000000000107';
const EOD_SUBSCRIBER_AMER = '00000000-0000-0000-0000-000000000111';

describe('pricing smoke tests (live Supabase)', () => {
  let auditCountBefore = 0;

  beforeAll(async () => {
    auditCountBefore = await countUsageAuditLog();
  });

  afterAll(async () => {
    const auditCountAfter = await countUsageAuditLog();
    expect(auditCountAfter).toBeGreaterThanOrEqual(auditCountBefore + 3);
  });

  it('allows real_time subscriber to access AAPL.O real_time price', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': REAL_TIME_SUBSCRIBER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.instrument.ticker).toBe('AAPL.O');
    expect(body.entitlement.served_latency).toBe('real_time');
    expect(typeof body.price.value).toBe('number');
  });

  it('denies delayed subscriber requesting real_time latency', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time',
      headers: { 'x-subscriber-id': DELAYED_SUBSCRIBER },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_LATENCY_DENIED' });
  });

  it('denies Kyoto Research Terminal by region for delayed tier', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=delayed',
      headers: { 'x-subscriber-id': APAC_DELAYED_SUBSCRIBER },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_REGION_DENIED' });
  });

  it('denies delayed subscriber for DAX index asset class', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/DAX/prices?latency=delayed',
      headers: { 'x-subscriber-id': DELAYED_SUBSCRIBER },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_ASSET_CLASS_DENIED' });
  });

  it('denies end-of-day AMER subscriber by region', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/AAPL.O/prices?latency=eod',
      headers: { 'x-subscriber-id': EOD_SUBSCRIBER_AMER },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: 'ENTITLEMENT_REGION_DENIED' });
  });
});
