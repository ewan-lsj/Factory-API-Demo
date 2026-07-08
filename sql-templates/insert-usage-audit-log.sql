-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Purpose: Record instrument-level pricing access for compliance audit.
-- Parameters:
--   :subscriber_id (uuid)
--   :endpoint (text)
--   :instrument_id (uuid)
--   :licensed_use (boolean)
INSERT INTO usage_audit_log (
  subscriber_id,
  endpoint,
  instrument_id,
  licensed_use
)
VALUES (
  :subscriber_id,
  :endpoint,
  :instrument_id,
  :licensed_use
)
RETURNING
  id,
  subscriber_id,
  endpoint,
  instrument_id,
  accessed_at,
  licensed_use;
