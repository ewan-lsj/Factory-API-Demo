import { describe, expect, it } from 'vitest';
import { buildCacheKey, getLatencyTtlMs, TtlCache } from '../src/cache/ttl-cache.js';

describe('TtlCache', () => {
  it('builds subscriber-scoped cache keys including served latency', () => {
    const key = buildCacheKey({
      endpoint: '/api/v1/pricing/instruments/AAPL.O/prices',
      subscriberId: '00000000-0000-0000-0000-000000000101',
      subscriberTier: 'real_time',
      ticker: 'aapl.o',
      requestedLatency: 'real_time',
      servedLatency: 'real_time',
      redistribution: false,
    });

    expect(key).toContain('00000000-0000-0000-0000-000000000101');
    expect(key).toContain('AAPL.O');
    expect(key).toContain('real_time');
  });

  it('uses latency-specific TTLs', () => {
    expect(getLatencyTtlMs('real_time')).toBe(3000);
    expect(getLatencyTtlMs('delayed')).toBe(60000);
    expect(getLatencyTtlMs('eod')).toBe(3600000);
  });

  it('expires cached success entries after TTL', () => {
    const cache = new TtlCache();
    const key = 'test-key';
    const body = { instrument: { ticker: 'AAPL.O' } };

    cache.setSuccess(key, body, 'real_time');
    expect(cache.get(key)?.kind).toBe('success');

    const originalNow = Date.now;
    Date.now = () => originalNow() + 4000;
    expect(cache.get(key)).toBeNull();
    Date.now = originalNow;
  });
});
