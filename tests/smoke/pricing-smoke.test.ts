import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { countUsageAuditLog } from '../../src/repositories/audit.js';

const REAL_TIME_SUBSCRIBER = '00000000-0000-0000-0000-000000000101';
const DELAYED_SUBSCRIBER = '00000000-0000-0000-0000-000000000105';
const EOD_SUBSCRIBER_AMER = '00000000-0000-0000-0000-000000000111';

describe('pricing smoke tests (live Supabase)', () => {
  let auditCountBefore = 0;

  beforeAll(async () => {
    auditCountBefore = await countUsageAuditLog();
  });

  afterAll(async () => {
    const auditCountAfter = await countUsageAuditLog();
    expect(auditCountAfter).toBeGreaterThanOrEqual(auditCountBefore + 2);
  });

  it('allows real_time subscriber to access VOD.L real_time price', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/VOD.L/prices?price_type=real_time',
      headers: { 'x-subscriber-id': REAL_TIME_SUBSCRIBER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.ticker).toBe('VOD.L');
    expect(body.price_type).toBe('real_time');
    expect(typeof body.price).toBe('number');
  });

  it('denies delayed subscriber requesting real_time latency', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/VOD.L/prices?price_type=real_time',
      headers: { 'x-subscriber-id': DELAYED_SUBSCRIBER },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: 'ENTITLEMENT_LATENCY_DENIED',
    });
  });

  it('denies end-of-day AMER subscriber by region for eod request', async () => {
    const app = await buildApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/pricing/instruments/VOD.L/prices?price_type=eod',
      headers: { 'x-subscriber-id': EOD_SUBSCRIBER_AMER },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({
      error: 'ENTITLEMENT_REGION_DENIED',
    });
  });
});
