interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }
}

export function latencyTtlMs(latency: "real_time" | "delayed" | "eod"): number {
  switch (latency) {
    case "real_time":
      return 3_000;
    case "delayed":
      return 60_000;
    case "eod":
      return 3_600_000;
  }
}

export const ENTITLEMENT_ERROR_TTL_MS = 30_000;
