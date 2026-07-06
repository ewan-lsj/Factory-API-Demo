-- Endpoint: all pricing routes (subscriber resolution)
-- Parameters: $1 = subscriber_id (uuid)
SELECT
  id,
  name,
  tier,
  region,
  redistribution_allowed,
  created_at
FROM subscribers
WHERE id = $1::uuid
LIMIT 1;
