import "dotenv/config";

export interface AppConfig {
  databaseUrl: string;
  host: string;
  port: number;
  cacheTtlMs: Record<"real_time" | "delayed" | "eod", number>;
  entitlementErrorCacheTtlMs: number;
}

export function loadConfig(): AppConfig {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  return {
    databaseUrl,
    host: process.env.HOST ?? "0.0.0.0",
    port: Number(process.env.PORT ?? 3000),
    cacheTtlMs: {
      real_time: 3_000,
      delayed: 60_000,
      eod: 3_600_000,
    },
    entitlementErrorCacheTtlMs: 30_000,
  };
}
