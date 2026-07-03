-- Serves instrument-level pricing audit writes for allowed and denied access.
-- Parameters: $1 subscriber_id (uuid), $2 endpoint (text), $3 instrument_id (uuid), $4 licensed_use (boolean)
INSERT INTO usage_audit_log (subscriber_id, endpoint, instrument_id, licensed_use)
VALUES ($1, $2, $3, $4)
RETURNING id, subscriber_id, endpoint, instrument_id, accessed_at, licensed_use;
