# EDS-8 Implementation Summary

## Scope

Implemented the governed market data API per the EDS-8 implementation plan:

- `GET /api/v1/pricing/instruments/{ticker}/prices` with `latency`, `redistribution`, and `allow_downgrade` query parameters
- `GET /api/v1/reference/instruments/{ticker}` for governed instrument reference data
- Entitlement enforcement for tier, asset class, latency, region, and redistribution
- Explicit latency downgrade (never silent) when `allow_downgrade=true`
- `usage_audit_log` writes for allowed and denied pricing access; fail-closed on audit failure
- Latency-aware TTL cache scoped by subscriber identity
- SQL templates under `/sql-templates`
- OpenAPI spec at `specs/market-data-v1.openapi.yaml`
- Kong gateway stub at `kong/market-data-v1.yaml`
- Versioned changelog at `docs/changelog.md`

## Test Results

- **26/26 tests passing** (unit, integration, governance, cache, and live Supabase smoke tests)
- Smoke tests validate real-time access, latency denial, APAC region denial, index asset-class denial, and EOD region denial against live Supabase data

## Key Files

| Area | Path |
|------|------|
| Entitlements | `src/entitlements/check-entitlement.ts` |
| Pricing service | `src/services/pricing.ts` |
| Reference service | `src/services/reference.ts` |
| Data access | `src/db/market-data-repository.ts` |
| Audit | `src/audit/usage-audit.ts` |
| OpenAPI | `specs/market-data-v1.openapi.yaml` |
| Kong stub | `kong/market-data-v1.yaml` |

## Jira

- Ticket: [EDS-8](https://fe-anysphere-demo.atlassian.net/browse/EDS-8)
