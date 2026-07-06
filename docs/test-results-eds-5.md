# EDS-5 Test Results

Generated: 2026-07-06

## Summary

| Suite | Files | Tests | Result |
|-------|-------|-------|--------|
| Unit (entitlements) | 1 | 6 | PASS |
| Unit (cache) | 1 | 3 | PASS |
| Unit (governance) | 1 | 2 | PASS |
| Integration (pricing route) | 1 | 3 | PASS |
| Smoke (live Supabase) | 1 | 3 | PASS |
| **Total** | **5** | **17** | **PASS** |

## Command

```bash
npm run build && npm test
```

## Coverage highlights

- Entitled real-time access returns price and audits `licensed_use=true`
- Delayed subscriber denied for `real_time` with `ENTITLEMENT_LATENCY_DENIED`
- Delayed subscriber denied for index asset class
- APAC delayed subscriber denied by region
- End-of-day subscriber denied for non-eod latency
- Redistribution denied unless subscriber and entitlement allow it
- Audit failure fails closed for licensed responses
- Cache key scoping and latency TTL behavior
- Live smoke: real_time subscriber allowed for VOD.L
- Live smoke: delayed subscriber denied for real_time
- Live smoke: end-of-day AMER subscriber denied by region
- Live smoke: `usage_audit_log` row count increases after smoke requests

## Artefacts

- OpenAPI: `specs/pricing-v1.openapi.yaml`
- Kong stub: `kong/pricing-v1.yaml`
- SQL templates: `sql-templates/`
- Changelog: `docs/changelog.md`
