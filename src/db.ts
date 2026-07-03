import { Pool } from "pg";
import { createSqlTemplateExecutor } from "./sqlTemplates.js";
import type { QueryExecutor } from "./types.js";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required");
    }

    pool = new Pool({ connectionString });
  }

  return pool;
}

export function createDbExecutor(databasePool: Pool = getPool()): QueryExecutor {
  return createSqlTemplateExecutor(async (sql, params) =>
    databasePool.query(sql, params),
  );
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
