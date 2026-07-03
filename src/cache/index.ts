import type { AppConfig } from "../config.js";
import type { Latency, SubscriberTier } from "../types.js";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheKeyParts {
  subscriberId: string;
  tier: SubscriberTier;
  ticker?: string;
  latency?: Latency;
  redistributionRequested: boolean;
  kind: "pricing" | "reference" | "entitlement-error";
}

export class ResponseCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();

  constructor(private readonly config: AppConfig) {}

  buildKey(parts: CacheKeyParts): string {
    return [
      parts.kind,
      parts.subscriberId,
      parts.tier,
      parts.ticker ?? "",
      parts.latency ?? "",
      parts.redistributionRequested ? "redist" : "no-redist",
    ].join(":");
  }

  get<T>(key: string, requesterTier: SubscriberTier): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    const cachedTier = key.split(":")[2] as SubscriberTier;
    if (cachedTier !== requesterTier) {
      return undefined;
    }

    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  setPricing<T>(parts: CacheKeyParts, value: T, latency: Latency): void {
    const key = this.buildKey({ ...parts, kind: "pricing", latency });
    this.set(key, value, this.config.cacheTtlMs[latency]);
  }

  getPricing<T>(parts: CacheKeyParts, latency: Latency, requesterTier: SubscriberTier): T | undefined {
    const key = this.buildKey({ ...parts, kind: "pricing", latency });
    return this.get<T>(key, requesterTier);
  }

  setEntitlementError(parts: CacheKeyParts, value: unknown): void {
    const key = this.buildKey({ ...parts, kind: "entitlement-error" });
    this.set(key, value, this.config.entitlementErrorCacheTtlMs);
  }

  getEntitlementError<T>(parts: CacheKeyParts, requesterTier: SubscriberTier): T | undefined {
    const key = this.buildKey({ ...parts, kind: "entitlement-error" });
    return this.get<T>(key, requesterTier);
  }

  clear(): void {
    this.store.clear();
  }
}
