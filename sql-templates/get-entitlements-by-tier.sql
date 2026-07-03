-- Serves entitlement policy lookup by subscriber tier.
-- Parameters: $1 subscriber_tier (text)
SELECT
  subscriber_tier,
  asset_class_scope,
  latency_scope,
  region_scope,
  redistribution_scope
FROM entitlements
WHERE subscriber_tier = $1;
