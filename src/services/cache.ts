import type { EntitlementErrorResponse, PriceType, PricingSuccessResponse } from '../types/domain.js';

export type CacheValue = PricingSuccessResponse | EntitlementErrorResponse;

interface CacheEntry {
  value: CacheValue;
  expiresAt: number;
}

const ENTITLEMENT_ERROR_TTL_MS = 30_000;

const LATENCY_TTL_MS: Record<PriceType, number> = {
  real_time: 3_000,
  delayed: 60_000,
  eod: 3_600_000,
};

export function buildCacheKey(input: {
  subscriberId: string;
  subscriberTier: string;
  ticker: string;
  priceType: PriceType;
  redistribution: boolean;
}): string {
  return [
    input.subscriberId,
    input.subscriberTier,
    input.ticker.toUpperCase(),
    input.priceType,
    input.redistribution ? 'redist:true' : 'redist:false',
  ].join('|');
}

export function getLatencyTtlMs(priceType: PriceType): number {
  return LATENCY_TTL_MS[priceType];
}

export class PricingCache {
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

  setSuccess(key: string, value: PricingSuccessResponse, priceType: PriceType): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + getLatencyTtlMs(priceType),
    });
  }

  setEntitlementError(key: string, value: EntitlementErrorResponse): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ENTITLEMENT_ERROR_TTL_MS,
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export const pricingCache = new PricingCache();
