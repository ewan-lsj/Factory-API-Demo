import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { QueryExecutor } from "./types.js";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const templatesDir = path.join(moduleDir, "..", "sql-templates");

const templateCache = new Map<string, string>();

export function loadSqlTemplate(name: string): string {
  const cached = templateCache.get(name);
  if (cached) {
    return cached;
  }

  const filePath = path.join(templatesDir, `${name}.sql`);
  const sql = readFileSync(filePath, "utf8");
  templateCache.set(name, sql);
  return sql;
}

export function createSqlTemplateExecutor(
  queryFn: (sql: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>,
): QueryExecutor {
  return {
    async query<T = Record<string, unknown>>(
      templateName: string,
      params: unknown[],
    ): Promise<T[]> {
      const sql = loadSqlTemplate(templateName);
      const result = await queryFn(sql, params);
      return result.rows as T[];
    },
  };
}

export function listSqlTemplates(): string[] {
  return [
    "get-subscriber-by-id",
    "get-instrument-by-ticker",
    "get-entitlements-by-tier",
    "get-instrument-price",
    "insert-usage-audit-log",
  ];
}
