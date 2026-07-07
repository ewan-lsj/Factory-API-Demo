import { isLatencyEntitled } from "./latency.js";
import type {
  EntitlementDecision,
  EntitlementPolicy,
  EntitlementRequest,
  Instrument,
  Subscriber,
} from "./types.js";

export function checkEntitlements(
  subscriber: Subscriber,
  instrument: Instrument,
  policy: EntitlementPolicy,
  request: EntitlementRequest,
): EntitlementDecision {
  if (!policy.assetClassScope.includes(instrument.assetClass)) {
    return {
      allowed: false,
      code: "ENTITLEMENT_ASSET_CLASS_DENIED",
      message: `Subscriber tier '${policy.subscriberTier}' is not entitled to asset class '${instrument.assetClass}'.`,
    };
  }

  if (!isLatencyEntitled(request.requestedLatency, policy.latencyScope)) {
    return {
      allowed: false,
      code: "ENTITLEMENT_LATENCY_DENIED",
      message: `Subscriber tier '${policy.subscriberTier}' is not entitled to latency '${request.requestedLatency}'.`,
    };
  }

  if (!policy.regionScope.includes(subscriber.region)) {
    return {
      allowed: false,
      code: "ENTITLEMENT_REGION_DENIED",
      message: `Subscriber region '${subscriber.region}' is outside the entitled region scope for tier '${policy.subscriberTier}'.`,
    };
  }

  if (
    request.redistributionRequested &&
    !(subscriber.redistributionAllowed && policy.redistributionScope)
  ) {
    return {
      allowed: false,
      code: "ENTITLEMENT_REDISTRIBUTION_DENIED",
      message: "Redistribution is not permitted for this subscriber and tier.",
    };
  }

  return { allowed: true };
}
