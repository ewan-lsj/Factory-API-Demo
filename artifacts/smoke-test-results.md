# API Smoke Test Results — EDS-3

Date: 2026-07-06

## Health check

```
GET /health
→ {"status":"ok","api_version":"v1"}
```

## Entitled real-time access

```
GET /api/v1/pricing/instruments/AAPL.O/prices?latency=real_time
Header: x-subscriber-id: 00000000-0000-0000-0000-000000000101 (real_time tier)
→ 200 OK
→ price.latency: real_time
→ entitlement.licensed_use: true
```

## Denied real-time access (delayed tier)

```
GET /api/v1/pricing/instruments/AAPL.O/prices?latency=real_time
Header: x-subscriber-id: 00000000-0000-0000-0000-000000000105 (delayed_15min tier)
→ 403 Forbidden
→ error.code: ENTITLEMENT_LATENCY_DENIED
```

## Test suite

19/19 tests passed (see test-results.txt).

## Artefacts delivered

| Artefact | Path |
|----------|------|
| OpenAPI spec | `specs/openapi.v1.yaml` |
| Kong gateway stub | `kong/business-data-api.v1.yaml` |
| SQL templates | `sql-templates/` |
| Changelog | `docs/changelog.md` |
| README | `README.md` |
