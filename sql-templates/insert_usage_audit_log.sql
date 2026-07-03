-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Record instrument-level pricing access in usage_audit_log.
-- Parameters:
--   $1 subscriber_id (uuid)  — requesting subscriber
--   $2 endpoint       (text)  — API endpoint path accessed
--   $3 instrument_id  (uuid)  — instrument accessed (nullable for non-instrument denials)
--   $4 licensed_use   (bool)  — true only when response is licensed for the subscriber
INSERT INTO usage_audit_log (subscriber_id, endpoint, instrument_id, licensed_use)
VALUES ($1, $2, $3, $4)
RETURNING id;
