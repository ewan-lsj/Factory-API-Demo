-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Parameters: $1 = instrument ticker
SELECT id, ticker, name, asset_class, exchange, country
FROM instruments
WHERE ticker = $1;
