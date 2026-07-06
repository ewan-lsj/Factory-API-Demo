import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { listSqlTemplates } from '../../src/lib/sql-templates.js';

describe('governance artifacts', () => {
  it('keeps SQL templates out of route handlers', () => {
    const routeSource = readFileSync(join(process.cwd(), 'src/routes/pricing.ts'), 'utf8');
    expect(routeSource).not.toMatch(/\bSELECT\b/i);
    expect(routeSource).not.toMatch(/\bINSERT\b/i);
    expect(routeSource).not.toMatch(/from\('subscribers'\)/);
  });

  it('ships all required SQL templates', () => {
    const templates = listSqlTemplates();
    expect(templates).toEqual([
      'subscriber-by-id',
      'instrument-by-ticker',
      'price-by-instrument-and-type',
      'entitlement-by-tier',
      'usage-audit-insert',
    ]);

    for (const template of templates) {
      const files = readdirSync(join(process.cwd(), 'sql-templates'));
      expect(files.some((file) => file.startsWith(template))).toBe(true);
    }
  });
});
