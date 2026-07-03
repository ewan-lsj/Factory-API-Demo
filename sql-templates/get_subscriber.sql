-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices, GET /api/v1/reference/instruments
-- Parameters: $1 = subscriber UUID
SELECT id, name, tier, region, redistribution_allowed
FROM subscribers
WHERE id = $1::uuid;
