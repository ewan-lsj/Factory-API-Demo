import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const templatesDir = join(process.cwd(), 'sql-templates');

export type SqlTemplateName =
  | 'get-subscriber'
  | 'get-instrument-by-ticker'
  | 'get-entitlement-by-tier'
  | 'get-price-for-instrument-latency'
  | 'insert-usage-audit-log';

const templateFiles: Record<SqlTemplateName, string> = {
  'get-subscriber': 'get-subscriber.sql',
  'get-instrument-by-ticker': 'get-instrument-by-ticker.sql',
  'get-entitlement-by-tier': 'get-entitlement-by-tier.sql',
  'get-price-for-instrument-latency': 'get-price-for-instrument-latency.sql',
  'insert-usage-audit-log': 'insert-usage-audit-log.sql',
};

export function getSqlTemplate(name: SqlTemplateName): string {
  return readFileSync(join(templatesDir, templateFiles[name]), 'utf8');
}

export function listSqlTemplates(): SqlTemplateName[] {
  return Object.keys(templateFiles) as SqlTemplateName[];
}
