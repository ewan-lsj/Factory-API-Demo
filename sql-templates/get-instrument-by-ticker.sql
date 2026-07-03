-- Serves instrument metadata lookup for entitlement checks.
-- Parameters: $1 ticker (text)
SELECT
  id,
  ticker,
  name,
  asset_class,
  exchange,
  country
FROM instruments
WHERE ticker = $1;
