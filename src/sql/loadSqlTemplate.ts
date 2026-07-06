import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const templatesRoot = join(dirname(fileURLToPath(import.meta.url)), "../../sql-templates");

export type SqlTemplateName =
  | "get-subscriber"
  | "get-entitlement"
  | "get-instrument-price"
  | "insert-usage-audit-log";

const templateFiles: Record<SqlTemplateName, string> = {
  "get-subscriber": "get-subscriber.sql",
  "get-entitlement": "get-entitlement.sql",
  "get-instrument-price": "get-instrument-price.sql",
  "insert-usage-audit-log": "insert-usage-audit-log.sql",
};

export function loadSqlTemplate(name: SqlTemplateName): string {
  const fileName = templateFiles[name];
  return readFileSync(join(templatesRoot, fileName), "utf8");
}

export function assertTemplateLoaded(name: SqlTemplateName): void {
  const sql = loadSqlTemplate(name);
  if (!sql.trim()) {
    throw new Error(`SQL template ${name} is empty`);
  }
}
