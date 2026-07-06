-- Endpoint: GET /api/v1/pricing/instruments/{ticker}/prices
-- Parameters:
--   :subscriber_id (uuid) — caller identity from x-subscriber-id header
--   :endpoint (text) — canonical API path accessed
--   :instrument_id (uuid, nullable) — instrument accessed; null for non-instrument denials
--   :licensed_use (boolean) — true only when licensed data is returned
--
-- Writes one audit row per instrument-level pricing access (allowed or denied).

INSERT INTO usage_audit_log (
  subscriber_id,
  endpoint,
  instrument_id,
  accessed_at,
  licensed_use
) VALUES (
  :subscriber_id,
  :endpoint,
  :instrument_id,
  now(),
  :licensed_use
);
