-- Serves subscriber lookup for entitlement checks.
-- Parameters: $1 subscriber_id (uuid)
SELECT
  id,
  name,
  tier,
  region,
  redistribution_allowed
FROM subscribers
WHERE id = $1;
