-- Endpoint: GET /api/v1/reference/instruments
-- Parameters: $1 = asset class scope array
SELECT id, ticker, name, asset_class, exchange, country
FROM instruments
WHERE asset_class = ANY($1::text[])
ORDER BY ticker;
