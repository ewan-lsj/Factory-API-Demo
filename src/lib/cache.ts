import type { PriceLatency, SubscriberTier } from "../types.js";

const LATENCY_TTL_MS: Record<PriceLatency, number> = {
  real_time: 3_000,
  delayed: 60_000,
  eod: 3_600_000,
};

const ENTITLEMENT_ERROR_TTL_MS = 30_000;

/** Latency rank for cache tier isolation — higher rank = more privileged data. */
const LATENCY_RANK: Record<PriceLatency, number> = {
  real_time: 3,
  delayed: 2,
  eod: 1,
};

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  latencyRank: number;
  subscriberTier: SubscriberTier;
}

export class ResponseCache {
  private store = new Map<string, CacheEntry<unknown>>();

  buildKey(params: {
    subscriberId: string;
    subscriberTier: SubscriberTier;
    ticker: string;
    requestedLatency: PriceLatency;
    redistribute: boolean;
  }): string {
    return [
      params.subscriberId,
      params.subscriberTier,
      params.ticker,
      params.requestedLatency,
      params.redistribute ? "1" : "0",
    ].join(":");
  }

  get<T>(
    key: string,
    subscriberTier: SubscriberTier,
    maxLatencyRank: number,
  ): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Never serve a higher-tier cached response to a lower-tier subscriber.
    if (entry.latencyRank > maxLatencyRank) {
      return undefined;
    }

    if (entry.subscriberTier !== subscriberTier) {
      return undefined;
    }

    return entry.value as T;
  }

  set<T>(
    key: string,
    value: T,
    effectiveLatency: PriceLatency,
    subscriberTier: SubscriberTier,
    isError = false,
  ): void {
    const ttl = isError
      ? ENTITLEMENT_ERROR_TTL_MS
      : LATENCY_TTL_MS[effectiveLatency];

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttl,
      latencyRank: LATENCY_RANK[effectiveLatency],
      subscriberTier,
    });
  }

  clear(): void {
    this.store.clear();
  }
}

export const responseCache = new ResponseCache();

export function getMaxLatencyRankForTier(tier: SubscriberTier): number {
  switch (tier) {
    case "real_time":
      return LATENCY_RANK.real_time;
    case "delayed_15min":
      return LATENCY_RANK.delayed;
    case "end_of_day":
      return LATENCY_RANK.eod;
  }
}
