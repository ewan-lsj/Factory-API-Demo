# Business Data API

Governed business-facing market data API over licensed pricing data stored in Supabase. Implements entitlement checks, usage audit logging, and read caching per the [Business Data API Conventions](https://fe-anysphere-demo.atlassian.net/wiki/spaces/~712020e4a58bd903be49e6910afada6b215d25/pages/163282945).

## Prerequisites

- Node.js 22+
- Supabase project with `subscribers`, `instruments`, `prices`, `entitlements`, and `usage_audit_log` tables
- `.env` with `SUPABASE_URL` and a server-side API key (see `.env.example`)

## Setup

```bash
cp .env.example .env
# Fill in Supabase URL and key from Supabase Dashboard → Project Settings → API
npm install
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with hot reload |
| `npm run build` | Compile TypeScript |
| `npm start` | Run compiled server |
| `npm test` | Run unit and route tests |
| `npm run lint` | Type-check |

## API Usage

### Get instrument price

```bash
curl -s "http://localhost:3000/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time" \
  -H "x-subscriber-id: 00000000-0000-0000-0000-000000000101" | jq
```

**Headers**

- `x-subscriber-id` (required) — UUID of the subscriber; tier and region are resolved from the database.

**Query parameters**

- `latency` (required) — `real_time`, `delayed`, or `eod`
- `redistribution` (optional, default `false`) — whether the caller intends to redistribute the data

### Example: entitled real-time access

Subscriber `00000000-0000-0000-0000-000000000101` (`real_time` tier, `AMER` region):

```bash
curl -s "http://localhost:3000/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time" \
  -H "x-subscriber-id: 00000000-0000-0000-0000-000000000101"
```

### Example: latency entitlement denied

Subscriber `00000000-0000-0000-0000-000000000105` (`delayed_15min` tier) requesting `real_time`:

```bash
curl -s "http://localhost:3000/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time" \
  -H "x-subscriber-id: 00000000-0000-0000-0000-000000000105"
```

Returns `403` with `ENTITLEMENT_LATENCY_DENIED`.

### Example: end-of-day entitled access

Subscriber `00000000-0000-0000-0000-000000000110` (`end_of_day` tier, `EMEA` region):

```bash
curl -s "http://localhost:3000/api/v1/pricing/instruments/VOD.L/prices?latency=eod" \
  -H "x-subscriber-id: 00000000-0000-0000-0000-000000000110"
```

## Demo limitations

- **RLS disabled** on Supabase tables — entitlement enforcement lives in this API layer only. Do not expose Supabase keys to customers.
- **SQL templates** in `/sql-templates` are canonical query artifacts; the data-access layer uses typed Supabase client calls because no direct Postgres connection string is configured.
- **`SUPABASE_SECRET_KEY`** may be stale in some environments; the server falls back to the publishable/anon key for demo testing.

## Artifacts

| Path | Purpose |
|------|---------|
| `specs/openapi.v1.yaml` | OpenAPI 3.1 specification |
| `kong/business-data-api.v1.yaml` | Kong gateway route stub |
| `sql-templates/` | Named SQL query templates |
| `docs/changelog.md` | Versioned API changelog |

## Health check

```bash
curl http://localhost:3000/health
```
