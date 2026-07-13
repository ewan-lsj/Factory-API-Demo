-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Fetch the latest price row for an instrument at the requested latency.
-- Parameters:
--   :instrument_id (uuid) — resolved instrument id
--   :price_type (text) — served latency: real_time | delayed | eod
SELECT
  p.id,
  p.instrument_id,
  p.price,
  p.currency,
  p.price_type,
  p.as_of_timestamp,
  p.created_at
FROM instruments i
JOIN prices p ON p.instrument_id = i.id
WHERE i.ticker = :ticker
  AND p.price_type = :price_type
ORDER BY p.as_of_timestamp DESC
LIMIT 1;
