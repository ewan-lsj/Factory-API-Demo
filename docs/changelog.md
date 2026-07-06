# Changelog

All notable API changes are documented in this file.

## [1.0.0] - 2026-07-06

### Added

- `GET /api/v1/pricing/instruments/{ticker}/prices` — instrument-level pricing with
  entitlement checks for subscriber tier, asset class, latency, region, and
  redistribution rights.
- SQL templates under `/sql-templates` for subscriber lookup, entitlement policy
  lookup, instrument price reads, and `usage_audit_log` writes.
- In-memory latency-scoped response cache with subscriber/request-scoped keys.
- OpenAPI specification at `specs/pricing-v1.openapi.yaml`.
- Mock Kong gateway stub at `kong/pricing-v1.yaml`.
- MCP tool `get_instrument_price` delegating to the shared governed service path.

### Security

- Entitlement enforcement is implemented in the API layer; Supabase RLS remains
  disabled in the demo project and must not be treated as production authorization.
