# Changelog

All notable API changes are documented here. Routes are versioned under `/api/v1`.

## [1.0.0] - 2026-07-06

### Added

- `GET /api/v1/pricing/instruments/{ticker}/prices` — governed instrument-level pricing endpoint.
  - Requires `x-subscriber-id` header to resolve subscriber tier, region, and redistribution rights.
  - Query parameters: `latency` (`real_time` | `delayed` | `eod`), optional `redistribution` (default `false`).
  - Enforces entitlements for asset class, latency, region, and redistribution before returning data.
  - Returns structured `403` with machine-readable codes (`ENTITLEMENT_LATENCY_DENIED`, `ENTITLEMENT_ASSET_CLASS_DENIED`, `ENTITLEMENT_REGION_DENIED`, `ENTITLEMENT_REDISTRIBUTION_DENIED`) when access is denied.
  - Writes `usage_audit_log` for every instrument-level access (allowed and denied); licensed responses fail closed if audit write fails.
  - In-memory read cache with TTL caps: `real_time` ≤ 3s, `delayed` ≤ 60s, `eod` ≤ 1h.
- OpenAPI spec: `specs/openapi.v1.yaml`
- Kong gateway stub: `kong/business-data-api.v1.yaml`
- SQL templates: `sql-templates/get-instrument-price.sql`, `sql-templates/insert-usage-audit-log.sql`
