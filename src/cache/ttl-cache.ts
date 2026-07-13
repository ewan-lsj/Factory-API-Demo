import type { EntitlementErrorCode, Latency, PricingSuccessBody } from '../entitlements/types.js';

export type CacheValue = PricingCacheSuccess | EntitlementErrorCache;

export interface PricingCacheSuccess {
  kind: 'success';
  body: PricingSuccessBody;
}

export interface EntitlementErrorCache {
  kind: 'error';
  body: { error: string; message: string };
}

interface CacheEntry {
  value: CacheValue;
  expiresAt: number;
}

const ENTITLEMENT_ERROR_TTL_MS = 30_000;

const LATENCY_TTL_MS: Record<Latency, number> = {
  real_time: 3_000,
  delayed: 60_000,
  eod: 3_600_000,
};

export function buildCacheKey(input: {
  endpoint: string;
  subscriberId: string;
  subscriberTier: string;
  ticker: string;
  requestedLatency: Latency;
  servedLatency: Latency;
  redistribution: boolean;
}): string {
  return [
    input.endpoint,
    input.subscriberId,
    input.subscriberTier,
    input.ticker.toUpperCase(),
    input.requestedLatency,
    input.servedLatency,
    input.redistribution ? 'redist:true' : 'redist:false',
  ].join('|');
}

export function getLatencyTtlMs(latency: Latency): number {
  return LATENCY_TTL_MS[latency];
}

export class TtlCache {
  private readonly store = new Map<string, CacheEntry>();

  get(key: string): CacheValue | null {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.value;
  }

  setSuccess(key: string, body: PricingSuccessBody, servedLatency: Latency): void {
    this.store.set(key, {
      value: { kind: 'success', body },
      expiresAt: Date.now() + getLatencyTtlMs(servedLatency),
    });
  }

  setEntitlementError(key: string, body: { error: string; message: string }): void {
    this.store.set(key, {
      value: { kind: 'error', body },
      expiresAt: Date.now() + ENTITLEMENT_ERROR_TTL_MS,
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export const pricingCache = new TtlCache();
