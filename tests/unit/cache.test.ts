import { describe, expect, it } from 'vitest';
import { buildCacheKey, getLatencyTtlMs, PricingCache } from '../../src/services/cache.js';

describe('PricingCache', () => {
  it('builds subscriber-scoped cache keys', () => {
    const key = buildCacheKey({
      subscriberId: '00000000-0000-0000-0000-000000000101',
      subscriberTier: 'real_time',
      ticker: 'vod.l',
      priceType: 'real_time',
      redistribution: false,
    });

    expect(key).toBe(
      '00000000-0000-0000-0000-000000000101|real_time|VOD.L|real_time|redist:false',
    );
  });

  it('uses latency-specific TTLs', () => {
    expect(getLatencyTtlMs('real_time')).toBe(3000);
    expect(getLatencyTtlMs('delayed')).toBe(60000);
    expect(getLatencyTtlMs('eod')).toBe(3600000);
  });

  it('expires cached success entries after TTL', () => {
    const cache = new PricingCache();
    const key = 'test-key';
    const value = {
      ticker: 'VOD.L',
      instrument_id: '00000000-0000-0000-0000-000000000201',
      price_type: 'real_time' as const,
      price: 1.23,
      currency: 'GBP',
      as_of_timestamp: '2026-07-02T23:04:01.013601+00:00',
      subscriber_tier: 'real_time' as const,
      redistribution: false,
    };

    cache.setSuccess(key, value, 'real_time');
    expect(cache.get(key)).toEqual(value);

    const originalNow = Date.now;
    Date.now = () => originalNow() + 4000;
    expect(cache.get(key)).toBeNull();
    Date.now = originalNow;
  });
});
