---
name: build-business-api
description: Builds governed business-facing APIs over licensed market data. Use when generating pricing, reference data, or other LSEG-style data APIs that require entitlements, SQL templates, audit logging, OpenAPI specs, Kong config stubs, and tests.
---

# Build Business API

Use this skill to turn licensed market data into a governed business API. The Business Data API Conventions Confluence doc is the source of truth; find and read it before generating code, then follow it over any ad hoc pattern.

## Required Pipeline

1. Inspect the relevant Supabase tables before writing endpoint code.
   - Confirm table names, columns, relationships, and constraints.
   - For pricing APIs, inspect `subscribers`, `instruments`, `prices`, `entitlements`, and `usage_audit_log`.

2. Generate the entitlements module.
   - Resolve subscriber tier from `subscribers.tier`.
   - Resolve asset class from `instruments.asset_class`.
   - Check tier, asset class, latency, region, and redistribution rights.
   - Never return `real_time` data to a subscriber not entitled to `real_time`.
   - Return an explicit entitlement error or explicit latency downgrade message when requested latency is not allowed.

3. Generate SQL templates in `/sql-templates`.
   - Do not put raw SQL in API handlers.
   - Use typed parameters only; never concatenate SQL strings.
   - Include one template for the data read and one template for the `usage_audit_log` write when instrument-level pricing is accessed.

4. Generate the fast-access API endpoint.
   - Use `/api/v1/{domain}/{resource}` naming.
   - Run entitlements before returning rows.
   - Write `usage_audit_log` for both entitled and denied instrument-level accesses.
   - Fail closed if an entitled pricing response cannot be audited.
   - Implement read caching with TTL based on latency scope: `real_time <= 3s`, `delayed <= 60s`, `eod <= 1h`.

5. Generate a mock Kong-exposed config stub.
   - Include route, upstream service, auth plugin placeholder, and rate-limit placeholder.
   - Do not include real credentials or secrets.

6. Generate tests.
   - Include at least one entitled scenario.
   - Include at least one not-entitled scenario.
   - Verify real-time data is denied or explicitly downgraded for non-real-time subscribers.
   - Verify `usage_audit_log` writes happen for allowed and denied instrument-level accesses.

7. Generate an OpenAPI spec in `/specs`.
   - Document success responses, entitlement `403` responses, and explicit latency downgrade fields.
   - Keep the spec versioned with the endpoint version.

8. Update the changelog.
   - Add a versioned changelog entry for every new API in the location used by the generated project.

## Output Checklist

- [ ] Supabase schema inspected.
- [ ] Business Data API Conventions Confluence doc read and followed.
- [ ] Entitlements module generated.
- [ ] SQL templates generated under `/sql-templates`.
- [ ] API handler generated without raw SQL.
- [ ] Usage audit write guaranteed for every instrument-level data access.
- [ ] Kong config stub generated.
- [ ] Tests cover entitled and not-entitled scenarios.
- [ ] OpenAPI spec generated under `/specs`.
- [ ] Versioned changelog entry added.
