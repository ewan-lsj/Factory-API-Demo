-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Parameters: $1 = instrument UUID, $2 = price_type (real_time | delayed | eod)
SELECT id, instrument_id, price::text, currency, price_type, as_of_timestamp
FROM prices
WHERE instrument_id = $1::uuid
  AND price_type = $2
ORDER BY as_of_timestamp DESC
LIMIT 10;
