# LSEG Market Data API Demo

Governed business-facing pricing API backed by Supabase Postgres.

## Setup

```bash
npm install
cp .env.example .env
# Set DATABASE_URL to your Supabase Postgres connection string
npm run dev
```

## Pricing endpoint

```http
GET /api/v1/pricing/instruments/VOD.L/prices?latency=delayed
X-Subscriber-Id: 00000000-0000-0000-0000-000000000101
```

## Scripts

- `npm run dev` - start the API in watch mode
- `npm test` - run entitlement, audit, cache, and handler guardrail tests
- `npm run build` - compile TypeScript

## Governance artifacts

- SQL templates: `sql-templates/`
- OpenAPI spec: `specs/pricing-v1.yaml`
- Kong stub: `kong/pricing-v1.yaml`
- Changelog: `docs/changelog.md`
