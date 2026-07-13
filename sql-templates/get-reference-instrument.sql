-- Endpoint: GET /api/v1/reference/instruments/{ticker}
-- Purpose: Return licensed reference metadata for one instrument.
-- Parameters:
--   :ticker (text) — path parameter
SELECT
  id,
  ticker,
  name,
  asset_class,
  exchange,
  country,
  created_at
FROM instruments
WHERE ticker = :ticker
LIMIT 1;
