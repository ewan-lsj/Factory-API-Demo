-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Fetch the latest price row for an instrument at the requested latency.
-- Parameters:
--   :instrument_id (uuid) — resolved instrument id
--   :price_type (text) — requested latency: real_time | delayed | eod
SELECT
  id,
  instrument_id,
  price,
  currency,
  price_type,
  as_of_timestamp,
  created_at
FROM prices
WHERE instrument_id = :instrument_id
  AND price_type = :price_type
ORDER BY as_of_timestamp DESC
LIMIT 1;
