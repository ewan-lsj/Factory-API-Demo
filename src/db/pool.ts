import { Pool } from "pg";
import type { AppConfig } from "../config.js";

let pool: Pool | undefined;

export function getPool(config: AppConfig): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      max: 10,
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

export function setPoolForTesting(testPool: Pool): void {
  pool = testPool;
}

export function resetPoolForTesting(): void {
  pool = undefined;
}
