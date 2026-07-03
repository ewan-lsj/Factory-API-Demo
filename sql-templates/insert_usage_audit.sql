-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Parameters: $1 = subscriber UUID, $2 = endpoint path, $3 = instrument UUID (nullable), $4 = licensed_use boolean
INSERT INTO usage_audit_log (subscriber_id, endpoint, instrument_id, licensed_use)
VALUES ($1::uuid, $2, $3::uuid, $4);
