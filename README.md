# LSEG Market Data API

Governed business-facing API for licensed market reference and pricing data stored in Supabase.

## Requirements

- Node.js 20+
- Supabase Postgres connection string (`DATABASE_URL`)

## Setup

```bash
cp .env.example .env
# Set DATABASE_URL to your Supabase pooler connection string
npm install
```

## Development

```bash
npm run dev
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/pricing/instruments/{ticker}/prices` | Instrument-level pricing (entitlements + audit) |
| GET | `/api/v1/reference/instruments` | Reference instrument list |
| GET | `/health` | Health check |

All data endpoints require the `X-Subscriber-Id` header.

### Pricing query parameters

- `latency` — `real_time` (default), `delayed`, or `eod`
- `redistribution` — `true` or `false` (default)

## Governance

This API follows the Business Data API Conventions:

- Entitlements enforced in the API layer (not Supabase RLS)
- No raw SQL in route handlers — queries live in `/sql-templates`
- Every instrument-level pricing access writes to `usage_audit_log`
- Audit failures fail closed for licensed data
- OpenAPI spec in `/specs`, Kong stub in `/gateway`

## Scripts

```bash
npm run build
npm test
npm run lint
```

## Security note

The demo Supabase tables intentionally have RLS disabled. Entitlement enforcement is demonstrated in this API layer. Do not expose the database directly to clients in production.
