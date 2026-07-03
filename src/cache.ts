import type { LatencyScope } from "./types.js";

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

export class ResponseCache<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();

  constructor(private readonly now: () => number = Date.now) {}

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }

    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }

    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    this.entries.set(key, {
      value,
      expiresAt: this.now() + ttlMs,
    });
  }

  clear(): void {
    this.entries.clear();
  }
}

export function buildCacheKey(input: {
  subscriberId: string;
  ticker: string;
  requestedLatency: LatencyScope;
  effectiveLatency: LatencyScope;
  redistributionIntent: boolean;
  outcome: "success" | "error";
}): string {
  return [
    input.subscriberId,
    input.ticker,
    input.requestedLatency,
    input.effectiveLatency,
    input.redistributionIntent ? "redist" : "no-redist",
    input.outcome,
  ].join(":");
}

export function cacheTtlForLatency(latency: LatencyScope): number {
  switch (latency) {
    case "real_time":
      return 3_000;
    case "delayed":
      return 60_000;
    case "eod":
      return 3_600_000;
    default:
      return 60_000;
  }
}

export const ENTITLEMENT_ERROR_CACHE_TTL_MS = 30_000;
