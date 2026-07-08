-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices, GET /api/v1/reference/instruments/{ticker}
-- Purpose: Resolve instrument metadata required for entitlement checks.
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
