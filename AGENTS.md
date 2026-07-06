# AGENTS.md

## Cursor Cloud specific instructions

This repository is a **greenfield demo**: the business-data MCP server / API has not
been built yet. The `build-business-api` skill (`.cursor/skills/build-business-api/SKILL.md`)
and the governance rule (`.cursor/rules/business-api-governance.mdc`) describe what to
generate. The purpose of this environment setup is only to make the Supabase backend
**testable** the moment the MCP server is built.

### Supabase backend (already provisioned — do not recreate)

The data layer lives in a Supabase project (referenced by `NEXT_PUBLIC_SUPABASE_URL`,
project ref `remeddyengbdcxgosiob`, name "API"). It is already populated with the tables
the skill targets, so a newly built server can query them immediately:

| table | rows | notes |
|---|---|---|
| `subscribers` | 15 | `tier`, `region`, `redistribution_allowed` |
| `instruments` | 40 | `ticker`, `asset_class`, `exchange`, `country` |
| `prices` | 120 | `instrument_id`, `price`, `currency`, `price_type` (`real_time`/`delayed`/`eod`) |
| `entitlements` | 3 | keyed by `subscriber_tier`; array scopes `asset_class_scope`, `latency_scope`, `region_scope`, plus `redistribution_scope` |
| `usage_audit_log` | 24 | one row per instrument-level access (allowed and denied) |

Tier → latency model (from `entitlements`): `real_time` tier ⊇ `{real_time,delayed,eod}`;
`delayed_15min` ⊇ `{delayed,eod}`; `end_of_day` ⊇ `{eod}`. The entitlements check the
built API must enforce is: `instrument.asset_class ∈ asset_class_scope` AND requested
latency `∈ latency_scope` AND `subscriber.region ∈ region_scope`.

### `.env` is auto-generated at VM startup — do NOT commit it

`.env` is **not** checked in (it is gitignored). The Cursor Cloud update script regenerates
it on every VM startup from the injected Cursor secrets, so the built MCP server can read
Supabase credentials via `.env` without any manual step. Keys written: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`,
`VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. `.env.example` is the
checked-in template. To refresh manually, re-run the update script's `.env` generation line.

### Gotchas

- **Row Level Security is disabled** on all five tables. That is why the `publishable`/`anon`
  key can read and write every row — convenient for the demo, but it means entitlement
  enforcement must live in the generated API layer (per the governance rule), never in RLS.
- **`SUPABASE_SECRET_KEY` currently fails auth (HTTP 401)** against this project — the stored
  secret appears stale/placeholder. Because RLS is off, the publishable key is enough to
  read/write for testing, so this does not block the demo. If the built server needs a valid
  service-role/secret key, refresh the `SUPABASE_SECRET_KEY` Cursor secret from
  Supabase Dashboard → Project Settings → API keys.
- The publishable key works as the `apikey` header on `/rest/v1/*`; `/rest/v1/` root returns
  401 by itself, which is normal — query an actual table (e.g. `/rest/v1/instruments`).
- Toolchain available: Node `v22`, npm `10`. Once the MCP is scaffolded with a `package.json`,
  the update script installs dependencies automatically (`npm install`, guarded on the file
  existing). No `package.json` exists yet.
