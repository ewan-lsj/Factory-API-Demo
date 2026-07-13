# Changelog

All notable API changes are documented in this file.

## [1.0.0] - 2026-07-08

### Added

- `GET /api/v1/pricing/instruments/{ticker}/prices` — governed instrument-level pricing endpoint with `latency`, `redistribution`, and `allow_downgrade` query parameters.
- `GET /api/v1/reference/instruments/{ticker}` — governed instrument reference data endpoint.
- Entitlement checks for subscriber tier, asset class, requested latency, region, and redistribution rights.
- Explicit latency downgrade responses when `allow_downgrade=true` (never silent downgrade).
- Structured `403` entitlement errors (`ENTITLEMENT_POLICY_NOT_FOUND`, `ENTITLEMENT_ASSET_CLASS_DENIED`, `ENTITLEMENT_LATENCY_DENIED`, `ENTITLEMENT_REGION_DENIED`, `ENTITLEMENT_REDISTRIBUTION_DENIED`).
- Mandatory `usage_audit_log` writes for allowed and denied instrument-level pricing access.
- Fail-closed behavior when audit logging fails for licensed responses.
- Latency-aware read cache (`real_time` ≤ 3s, `delayed` ≤ 60s, `eod` ≤ 1h; entitlement errors ≤ 30s).
- SQL templates under `/sql-templates` for subscriber, instrument, price, entitlement, and audit queries.
- OpenAPI spec at `specs/market-data-api.v1.yaml` (alias: `specs/market-data-v1.openapi.yaml`).
- Kong gateway stub at `kong/market-data-api.yaml` (alias: `kong/market-data-v1.yaml`).
