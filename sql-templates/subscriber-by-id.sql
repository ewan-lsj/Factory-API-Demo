-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Resolve subscriber identity and tier for entitlement checks.
-- Parameters:
--   :subscriber_id (uuid) — x-subscriber-id header value
SELECT
  id,
  name,
  tier,
  region,
  redistribution_allowed,
  created_at
FROM subscribers
WHERE id = :subscriber_id
LIMIT 1;
