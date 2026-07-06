-- Endpoint: instrument-level pricing access audit
-- Parameters: $1 = subscriber_id (uuid), $2 = endpoint (text), $3 = instrument_id (uuid), $4 = licensed_use (boolean)
INSERT INTO usage_audit_log (subscriber_id, endpoint, instrument_id, licensed_use, accessed_at)
VALUES ($1::uuid, $2, $3::uuid, $4, NOW())
RETURNING id, subscriber_id, endpoint, instrument_id, licensed_use, accessed_at;
