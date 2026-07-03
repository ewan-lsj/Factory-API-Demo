# Changelog

All notable API changes are documented here. Version numbers follow the route version (`/api/v1/...`).

## [1.0.0] - 2026-07-03

### Added

- **`GET /api/v1/pricing/instruments/{ticker}/prices`** — instrument-level pricing endpoint with full entitlement enforcement.
  - Subscriber identified via `x-subscriber-id` header; tier resolved from `subscribers.tier` (never client-supplied).
  - Asset class resolved from `instruments.asset_class`.
  - Entitlement checks for tier, asset class, latency, region, and redistribution.
  - Explicit latency downgrade with `downgrade_message` when requested latency exceeds entitlement (no silent downgrade).
  - Real-time price data never returned to subscribers without `real_time` in `latency_scope`.
  - `usage_audit_log` written for every instrument-level access (entitled and denied).
  - Fail-closed: pricing data withheld if audit write fails.
  - Latency-scoped response cache (real_time ≤ 3s, delayed ≤ 60s, eod ≤ 1h).
- OpenAPI spec: [`specs/pricing-v1.yaml`](../specs/pricing-v1.yaml)
- Kong gateway stub: [`gateway/kong.pricing-v1.yaml`](../gateway/kong.pricing-v1.yaml)
- SQL templates: [`sql-templates/get_instrument_price.sql`](../sql-templates/get_instrument_price.sql), [`sql-templates/insert_usage_audit_log.sql`](../sql-templates/insert_usage_audit_log.sql)

### Security

- Supabase RLS is intentionally disabled on demo tables (`subscribers`, `instruments`, `prices`, `entitlements`, `usage_audit_log`). Entitlement enforcement is implemented in the API layer per demo conventions. Do not enable Supabase RLS as a substitute for the entitlements module.
