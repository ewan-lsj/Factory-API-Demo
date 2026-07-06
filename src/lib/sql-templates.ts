import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const templatesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'sql-templates');

export type SqlTemplateName =
  | 'subscriber-by-id'
  | 'instrument-by-ticker'
  | 'price-by-instrument-and-type'
  | 'entitlement-by-tier'
  | 'usage-audit-insert';

const templateFiles: Record<SqlTemplateName, string> = {
  'subscriber-by-id': 'subscriber-by-id.sql',
  'instrument-by-ticker': 'instrument-by-ticker.sql',
  'price-by-instrument-and-type': 'price-by-instrument-and-type.sql',
  'entitlement-by-tier': 'entitlement-by-tier.sql',
  'usage-audit-insert': 'usage-audit-insert.sql',
};

export function getSqlTemplate(name: SqlTemplateName): string {
  const fileName = templateFiles[name];
  return readFileSync(join(templatesDir, fileName), 'utf8');
}

export function listSqlTemplates(): SqlTemplateName[] {
  return Object.keys(templateFiles) as SqlTemplateName[];
}
