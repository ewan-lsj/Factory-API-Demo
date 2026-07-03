# Changelog

## v1.0.0 - 2026-07-03

### Added

- `GET /api/v1/pricing/instruments/{ticker}/prices`
  - Requires `X-Subscriber-Id` header and `latency` query parameter (`real_time`, `delayed`, or `eod`).
  - Optional `redistribution` query parameter (`true`/`false`) to declare redistribution intent.
  - Enforces subscriber tier, asset class, latency, region, and redistribution entitlements before returning pricing data.
  - Returns structured `403` responses with entitlement error codes when access is denied.
  - Returns explicit latency downgrade metadata when a requested latency is not entitled but a lower latency is available.
  - Writes one `usage_audit_log` row for every instrument-level allowed or denied access attempt.
  - Fails closed when an entitled pricing response cannot be audited.
  - Applies subscriber-scoped response caching with latency-aware TTL limits.
