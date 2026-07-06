import type { Latency } from "../types.js";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS: Record<Latency | "error", number> = {
  real_time: 3_000,
  delayed: 60_000,
  eod: 3_600_000,
  error: 30_000,
};

export class PricingCache {
  private store = new Map<string, CacheEntry<unknown>>();

  buildKey(parts: {
    subscriberId: string;
    ticker: string;
    requestedLatency: Latency;
    servedLatency: Latency;
    redistribution: boolean;
  }): string {
    return [
      parts.subscriberId,
      parts.ticker.toUpperCase(),
      parts.requestedLatency,
      parts.servedLatency,
      parts.redistribution ? "redist" : "no-redist",
    ].join(":");
  }

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, servedLatency: Latency | "error"): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + CACHE_TTL_MS[servedLatency],
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export const pricingCache = new PricingCache();
