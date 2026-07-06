-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Parameters:
--   :ticker (text) — instrument ticker symbol, case-insensitive match
--   :latency (text) — requested price_type: real_time | delayed | eod
--
-- Returns the latest price row for the instrument at the requested latency.
-- Joins instruments to resolve asset_class for entitlement checks in the API layer.

SELECT
  p.id,
  p.instrument_id,
  p.price,
  p.currency,
  p.price_type,
  p.as_of_timestamp,
  i.id AS instrument_id_resolved,
  i.ticker,
  i.name,
  i.asset_class,
  i.exchange,
  i.country
FROM instruments i
JOIN prices p ON p.instrument_id = i.id
WHERE upper(i.ticker) = upper(:ticker)
  AND p.price_type = :latency
ORDER BY p.as_of_timestamp DESC
LIMIT 1;
