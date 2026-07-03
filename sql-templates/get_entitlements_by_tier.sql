-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices, GET /api/v1/reference/instruments
-- Parameters: $1 = subscriber tier
SELECT subscriber_tier, asset_class_scope, latency_scope, region_scope, redistribution_scope
FROM entitlements
WHERE subscriber_tier = $1;
