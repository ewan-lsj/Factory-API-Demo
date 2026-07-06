-- Endpoint: all pricing routes (entitlement policy lookup)
-- Parameters: $1 = subscriber_tier (text)
SELECT
  subscriber_tier,
  asset_class_scope,
  latency_scope,
  region_scope,
  redistribution_scope,
  created_at
FROM entitlements
WHERE subscriber_tier = $1
LIMIT 1;
