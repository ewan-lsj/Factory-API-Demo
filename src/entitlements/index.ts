import type {
  EntitlementRequest,
  EntitlementResult,
  EntitlementErrorCode,
  Latency,
  LatencyDowngrade,
} from "../types.js";

const LATENCY_RANK: Record<Latency, number> = {
  real_time: 0,
  delayed: 1,
  eod: 2,
};

const LATENCY_ORDER: Latency[] = ["real_time", "delayed", "eod"];

interface LatencyResolution {
  allowed: boolean;
  effectiveLatency?: Latency;
  downgrade?: LatencyDowngrade;
  errorCode?: EntitlementErrorCode;
  message?: string;
}

function resolveLatency(requested: Latency, allowed: Latency[]): LatencyResolution {
  if (allowed.includes(requested)) {
    return { allowed: true, effectiveLatency: requested };
  }

  const requestedRank = LATENCY_RANK[requested];
  const lowerEntitled = allowed
    .filter((latency) => LATENCY_RANK[latency] > requestedRank)
    .sort((a, b) => LATENCY_RANK[a] - LATENCY_RANK[b]);

  if (lowerEntitled.length > 0) {
    const served = lowerEntitled[0];
    return {
      allowed: true,
      effectiveLatency: served,
      downgrade: {
        requested,
        served,
        message: `Requested latency '${requested}' is not entitled; serving '${served}' instead.`,
      },
    };
  }

  const bestEntitled = LATENCY_ORDER.filter((latency) => allowed.includes(latency));
  if (bestEntitled.length === 0) {
    return {
      allowed: false,
      errorCode: "ENTITLEMENT_LATENCY_DENIED",
      message: "Subscriber is not entitled to any latency scope for this request.",
    };
  }

  return {
    allowed: false,
    errorCode: "ENTITLEMENT_LATENCY_DENIED",
    message: `Requested latency '${requested}' is not entitled and no lower entitled latency is available.`,
  };
}

export function evaluateEntitlements(request: EntitlementRequest): EntitlementResult {
  const { subscriber, instrument, entitlements, requestedLatency, redistributionRequested } =
    request;

  if (!entitlements.asset_class_scope.includes(instrument.asset_class)) {
    return {
      allowed: false,
      errorCode: "ENTITLEMENT_ASSET_CLASS_DENIED",
      message: `Subscriber tier '${subscriber.tier}' is not entitled to asset class '${instrument.asset_class}'.`,
    };
  }

  if (!entitlements.region_scope.includes(subscriber.region)) {
    return {
      allowed: false,
      errorCode: "ENTITLEMENT_REGION_DENIED",
      message: `Subscriber region '${subscriber.region}' is outside the entitled region scope.`,
    };
  }

  if (redistributionRequested) {
    const redistributionAllowed =
      subscriber.redistribution_allowed && entitlements.redistribution_scope;
    if (!redistributionAllowed) {
      return {
        allowed: false,
        errorCode: "ENTITLEMENT_REDISTRIBUTION_DENIED",
        message: "Subscriber is not entitled to redistribute this data.",
      };
    }
  }

  const latencyResult = resolveLatency(requestedLatency, entitlements.latency_scope);
  if (!latencyResult.allowed || !latencyResult.effectiveLatency) {
    return {
      allowed: false,
      errorCode: latencyResult.errorCode ?? "ENTITLEMENT_LATENCY_DENIED",
      message:
        latencyResult.message ??
        "Subscriber is not entitled to the requested latency scope.",
    };
  }

  if (
    latencyResult.effectiveLatency === "real_time" &&
    !entitlements.latency_scope.includes("real_time")
  ) {
    return {
      allowed: false,
      errorCode: "ENTITLEMENT_LATENCY_DENIED",
      message: "Real-time price data cannot be returned to this subscriber.",
    };
  }

  return {
    allowed: true,
    effectiveLatency: latencyResult.effectiveLatency,
    downgrade: latencyResult.downgrade,
  };
}

export function filterReferenceAssetClasses<T extends { asset_class: string; country: string }>(
  instruments: T[],
  entitlements: EntitlementRequest["entitlements"],
  subscriberRegion: string
): T[] {
  return instruments.filter(
    (instrument) =>
      entitlements.asset_class_scope.includes(
        instrument.asset_class as EntitlementRequest["instrument"]["asset_class"]
      ) && entitlements.region_scope.includes(subscriberRegion)
  );
}
