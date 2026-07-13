import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

describe('governance static checks', () => {
  it('includes a versioned changelog entry for v1', () => {
    const changelog = readFileSync(join(process.cwd(), 'docs/changelog.md'), 'utf8');
    expect(changelog).toMatch(/## \[1\.0\.0\]/);
    expect(changelog).toContain('/api/v1/pricing/instruments/{ticker}/prices');
    expect(changelog).toContain('/api/v1/reference/instruments/{ticker}');
  });

  it('ships plan-named OpenAPI and Kong artefacts', () => {
    expect(existsSync(join(process.cwd(), 'specs/market-data-api.v1.yaml'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'kong/market-data-api.yaml'))).toBe(true);
  });

  it('documents entitlement 403 schemas in plan-named OpenAPI spec', () => {
    const spec = parseYaml(readFileSync(join(process.cwd(), 'specs/market-data-api.v1.yaml'), 'utf8'));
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
    expect(spec.components.schemas.EntitlementErrorResponse.properties.error.enum).toContain(
      'ENTITLEMENT_POLICY_NOT_FOUND',
    );
  });
});
