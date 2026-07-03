# Changelog

## v1.0.0 — 2026-07-03

### Added
- `GET /api/v1/pricing/instruments/{ticker}/prices` — instrument-level pricing with entitlement checks, explicit latency downgrade, usage audit logging, and latency-scoped caching.
- `GET /api/v1/reference/instruments` — reference instrument listing filtered by subscriber tier entitlements.
- Entitlements module evaluating tier, asset class, latency, region, and redistribution rights.
- Parameterized SQL templates under `/sql-templates`.
- OpenAPI spec at `/specs/pricing-v1.openapi.yaml`.
- Kong gateway config stub at `/gateway/kong.pricing-v1.yaml`.
