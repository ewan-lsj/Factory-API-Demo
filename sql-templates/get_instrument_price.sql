-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Fetch the latest price for an instrument by ticker and price type.
-- Parameters:
--   $1 ticker     (text)  — instrument ticker symbol
--   $2 price_type (text)  — one of: real_time, delayed, eod
SELECT
  p.id,
  p.price,
  p.currency,
  p.price_type,
  p.as_of_timestamp,
  i.id AS instrument_id,
  i.ticker,
  i.name,
  i.asset_class,
  i.exchange,
  i.country
FROM prices p
INNER JOIN instruments i ON i.id = p.instrument_id
WHERE i.ticker = $1
  AND p.price_type = $2
ORDER BY p.as_of_timestamp DESC
LIMIT 1;
