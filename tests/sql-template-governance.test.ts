import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { listSqlTemplates } from '../src/lib/sql-templates.js';

describe('sql-template governance', () => {
  it('keeps SQL templates out of route handlers', () => {
    for (const routeFile of ['pricing.ts', 'reference.ts']) {
      const routeSource = readFileSync(join(process.cwd(), 'src/routes', routeFile), 'utf8');
      expect(routeSource).not.toMatch(/\bSELECT\b/i);
      expect(routeSource).not.toMatch(/\bINSERT\b/i);
      expect(routeSource).not.toMatch(/from\('subscribers'\)/);
    }
  });

  it('ships all required SQL templates', () => {
    const templates = listSqlTemplates();
    expect(templates).toEqual([
      'get-subscriber',
      'get-subscriber-by-id',
      'get-instrument-by-ticker',
      'get-reference-instrument',
      'get-entitlement-by-tier',
      'get-price-for-instrument-latency',
      'get-instrument-price',
      'insert-usage-audit-log',
    ]);

    const files = readdirSync(join(process.cwd(), 'sql-templates'));
    for (const template of templates) {
      expect(files.some((file) => file.startsWith(template))).toBe(true);
    }
  });

  it('parses OpenAPI spec and includes entitlement error responses', () => {
    const spec = parseYaml(readFileSync(join(process.cwd(), 'specs/market-data-v1.openapi.yaml'), 'utf8'));
    expect(spec.paths['/api/v1/pricing/instruments/{ticker}/prices']).toBeTruthy();
    expect(spec.paths['/api/v1/reference/instruments/{ticker}']).toBeTruthy();

    const pricing403 =
      spec.paths['/api/v1/pricing/instruments/{ticker}/prices'].get.responses['403'].content[
        'application/json'
      ].schema.$ref;
    expect(pricing403).toBe('#/components/schemas/EntitlementErrorResponse');
    expect(spec.components.schemas.EntitlementErrorResponse.properties.error.enum).toContain(
      'ENTITLEMENT_LATENCY_DENIED',
    );
  });
});
