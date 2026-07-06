import type {
  Entitlement,
  EntitlementDenied,
  EntitlementResult,
  Instrument,
  Latency,
  Subscriber,
} from "../types.js";

export function checkEntitlements(
  subscriber: Subscriber,
  instrument: Instrument,
  entitlement: Entitlement,
  requestedLatency: Latency,
  redistribution: boolean,
): EntitlementResult {
  if (!entitlement.asset_class_scope.includes(instrument.asset_class)) {
    return denied(
      "ENTITLEMENT_ASSET_CLASS_DENIED",
      `Subscriber tier '${subscriber.tier}' is not entitled to asset class '${instrument.asset_class}'.`,
      {
        subscriber_tier: subscriber.tier,
        asset_class: instrument.asset_class,
        allowed_asset_classes: entitlement.asset_class_scope,
      },
    );
  }

  if (!entitlement.region_scope.includes(subscriber.region)) {
    return denied(
      "ENTITLEMENT_REGION_DENIED",
      `Subscriber region '${subscriber.region}' is not in the entitled region scope.`,
      {
        subscriber_region: subscriber.region,
        allowed_regions: entitlement.region_scope,
      },
    );
  }

  if (!entitlement.latency_scope.includes(requestedLatency)) {
    return denied(
      "ENTITLEMENT_LATENCY_DENIED",
      `Subscriber tier '${subscriber.tier}' is not entitled to '${requestedLatency}' latency.`,
      {
        subscriber_tier: subscriber.tier,
        requested_latency: requestedLatency,
        allowed_latencies: entitlement.latency_scope,
      },
    );
  }

  if (redistribution && (!subscriber.redistribution_allowed || !entitlement.redistribution_scope)) {
    return denied(
      "ENTITLEMENT_REDISTRIBUTION_DENIED",
      "Redistribution is not permitted for this subscriber and entitlement tier.",
      {
        subscriber_redistribution_allowed: subscriber.redistribution_allowed,
        entitlement_redistribution_scope: entitlement.redistribution_scope,
      },
    );
  }

  return {
    allowed: true,
    servedLatency: requestedLatency,
  };
}

function denied(
  code: EntitlementDenied["code"],
  message: string,
  details: Record<string, unknown>,
): EntitlementDenied {
  return { allowed: false, code, message, details };
}
