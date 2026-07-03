# LSEG Market Data Demo API

Governed business-facing pricing API over licensed market data stored in Supabase. Implements entitlement checks, SQL templates, usage audit logging, and latency-aware caching per the [Business Data API Conventions](https://anysphere-team-lmf8jqsv.atlassian.net/wiki/spaces/~712020e4a58bd903be49e6910afada6b215d25/pages/7995393).

## Prerequisites

- Node.js 20+
- Supabase project with `subscribers`, `instruments`, `prices`, `entitlements`, and `usage_audit_log` tables
- Service role key and Postgres connection string

## Setup

```bash
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DATABASE_URL
npm install
```

## Run

```bash
npm run dev    # development with hot reload
npm start      # production
```

## Test

```bash
npm test
```

## API

### `GET /api/v1/pricing/instruments/{ticker}/prices`

Fetch the latest price for an instrument, governed by subscriber entitlements.

**Headers**

| Header | Required | Description |
|--------|----------|-------------|
| `x-subscriber-id` | Yes | UUID of the requesting subscriber |

**Query parameters**

| Param | Required | Description |
|-------|----------|-------------|
| `latency` | No | `real_time`, `delayed`, or `eod` (default: `real_time`) |
| `redistribute` | No | `true`/`1` to request redistribution rights |

**Example**

```bash
curl -H "x-subscriber-id: <uuid>" \
  "http://localhost:3000/api/v1/pricing/instruments/AAPL/prices?latency=real_time"
```

## Project layout

| Path | Purpose |
|------|---------|
| `src/routes/pricing.ts` | Pricing endpoint handler |
| `src/lib/entitlements.ts` | Entitlement checks and latency downgrade |
| `src/lib/audit.ts` | Usage audit log writes (fail-closed) |
| `src/lib/cache.ts` | Latency-scoped response cache |
| `sql-templates/` | Parameterized SQL templates (no raw SQL in handlers) |
| `specs/pricing-v1.yaml` | OpenAPI specification |
| `gateway/kong.pricing-v1.yaml` | Mock Kong gateway config stub |
| `docs/changelog.md` | Versioned API changelog |

## Security note

Supabase RLS is intentionally disabled on demo tables. Entitlement enforcement is implemented in the API layer, not via Supabase RLS policies. Do not enable RLS as a substitute for the entitlements module in this demo.
