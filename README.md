# Business Data API

Governed business-facing market data API over licensed Supabase pricing data.
Implements [Business Data API Conventions](https://fe-anysphere-demo.atlassian.net/wiki/spaces/~712020e4a58bd903be49e6910afada6b215d25/pages/163282945/Business+Data+API+Conventions+Endpoint+Shape+Entitlements+Data+Access+Audit+Compliance+and+Caching)
with entitlement checks, audit logging, SQL templates, OpenAPI, and a Kong stub.

## Prerequisites

- Node.js 22+
- `.env` with Supabase credentials (auto-generated in Cursor Cloud from secrets)

## Setup

```bash
npm install
```

## Run

```bash
# HTTP API (default port 3000)
npm run dev

# MCP server (stdio)
npm run mcp
```

## Test

```bash
npm test
npm run typecheck
```

Integration tests call the live Supabase demo project and require valid `.env` keys.

## Example request

```bash
curl -s \
  -H "x-subscriber-id: 00000000-0000-0000-0000-000000000101" \
  "http://localhost:3000/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time"
```

`x-subscriber-id` is a **demo trust boundary**: in production it must be set by the
API gateway after authentication (see `kong/pricing-v1.yaml` placeholder).

## Demo limitations

- **RLS disabled** on all Supabase tables — entitlement enforcement lives only in
  this API layer. Direct Supabase access with the publishable key bypasses licensing.
- **`SUPABASE_SECRET_KEY` may be stale** — the service uses the working publishable/anon
  key from `.env` for reads and audit writes.
- **No silent latency downgrade** — disallowed latency returns structured `403` with
  machine-readable entitlement codes.

## Project layout

| Path | Purpose |
|------|---------|
| `src/services/` | Shared governed business logic |
| `src/api/` | HTTP adapters |
| `src/mcp/` | MCP tool adapter |
| `src/entitlements/` | Entitlement evaluation |
| `sql-templates/` | Named SQL templates (no inline SQL in handlers) |
| `specs/` | OpenAPI contracts |
| `kong/` | Mock gateway configuration |
| `docs/changelog.md` | Versioned API changelog |
| `tests/` | Unit and integration tests |

## Related

- Jira: [EDS-4](https://fe-anysphere-demo.atlassian.net/browse/EDS-4)
