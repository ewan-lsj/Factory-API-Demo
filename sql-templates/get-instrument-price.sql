-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Parameters: $1 = ticker (text), $2 = price_type / requested latency (text)
SELECT
  i.id AS instrument_id,
  i.ticker,
  i.name AS instrument_name,
  i.asset_class,
  i.exchange,
  i.country,
  p.id AS price_id,
  p.price,
  p.currency,
  p.price_type,
  p.as_of_timestamp
FROM instruments i
INNER JOIN prices p ON p.instrument_id = i.id
WHERE i.ticker = $1
  AND p.price_type = $2
LIMIT 1;
