import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const templateCache = new Map<string, string>();

let sqlClient: ReturnType<typeof postgres> | null = null;

export function loadSqlTemplate(name: string): string {
  const cached = templateCache.get(name);
  if (cached) {
    return cached;
  }

  const path = join(process.cwd(), "sql-templates", `${name}.sql`);
  const sql = readFileSync(path, "utf-8");
  templateCache.set(name, sql);
  return sql;
}

export function clearTemplateCache(): void {
  templateCache.clear();
}

function getSqlClient(): ReturnType<typeof postgres> {
  if (sqlClient) {
    return sqlClient;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must be set for SQL template execution");
  }

  sqlClient = postgres(databaseUrl, { prepare: true });
  return sqlClient;
}

export function setSqlClient(client: ReturnType<typeof postgres>): void {
  sqlClient = client;
}

export function resetSqlClient(): void {
  sqlClient = null;
}

export async function executeSqlTemplate<T>(
  templateName: string,
  params: unknown[],
): Promise<T[]> {
  const sql = loadSqlTemplate(templateName);
  const client = getSqlClient();
  return client.unsafe<T[]>(sql, params as postgres.ParameterOrJSON<any>[]);
}
