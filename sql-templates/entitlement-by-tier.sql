-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Load entitlement policy for a subscriber tier.
-- Parameters:
--   :subscriber_tier (text) — resolved from subscribers.tier
SELECT
  subscriber_tier,
  asset_class_scope,
  latency_scope,
  region_scope,
  redistribution_scope,
  created_at
FROM entitlements
WHERE subscriber_tier = :subscriber_tier
LIMIT 1;
