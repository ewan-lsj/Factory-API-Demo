import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Pool, QueryResultRow } from "pg";

const templatesDir = join(dirname(fileURLToPath(import.meta.url)), "../../sql-templates");

const templateCache = new Map<string, string>();

function loadTemplate(name: string): string {
  const cached = templateCache.get(name);
  if (cached) {
    return cached;
  }

  const sql = readFileSync(join(templatesDir, `${name}.sql`), "utf8");
  templateCache.set(name, sql);
  return sql;
}

export async function runTemplate<T extends QueryResultRow>(
  pool: Pool,
  name: string,
  params: unknown[]
): Promise<T[]> {
  const sql = loadTemplate(name);
  const result = await pool.query<T>(sql, params);
  return result.rows;
}

export type TemplateRunner = typeof runTemplate;

export function clearTemplateCacheForTesting(): void {
  templateCache.clear();
}
