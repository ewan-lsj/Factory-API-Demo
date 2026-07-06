# Changelog

All notable API changes are documented in this file.

## [1.0.0] - 2026-07-06

### Added

- `GET /api/v1/pricing/instruments/{ticker}/prices` — governed instrument-level pricing endpoint.
- Entitlement checks for subscriber tier, asset class, requested latency, region, and redistribution rights.
- Structured `403` entitlement errors (`ENTITLEMENT_ASSET_CLASS_DENIED`, `ENTITLEMENT_LATENCY_DENIED`, `ENTITLEMENT_REGION_DENIED`, `ENTITLEMENT_REDISTRIBUTION_DENIED`).
- Mandatory `usage_audit_log` writes for allowed and denied instrument-level pricing access.
- Fail-closed behavior when audit logging fails for licensed responses.
- Latency-aware read cache (`real_time` ≤ 3s, `delayed` ≤ 60s, `eod` ≤ 1h; entitlement errors ≤ 30s).
- SQL templates under `/sql-templates` for subscriber, instrument, price, entitlement, and audit queries.
- OpenAPI spec at `specs/pricing-v1.openapi.yaml`.
- Kong gateway stub at `kong/pricing-v1.yaml`.
