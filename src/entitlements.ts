import type {
  EntitlementFailure,
  EntitlementPolicy,
  Instrument,
  LatencyDowngrade,
  LatencyScope,
  PricingRequest,
  Subscriber,
} from "./types.js";
import { LATENCY_ORDER } from "./types.js";

const LATENCY_LABELS: Record<LatencyScope, string> = {
  real_time: "real-time",
  delayed: "delayed",
  eod: "end-of-day",
};

export function resolveEffectiveLatency(
  requestedLatency: LatencyScope,
  latencyScope: LatencyScope[],
): LatencyScope | EntitlementFailure {
  if (latencyScope.includes(requestedLatency)) {
    return requestedLatency;
  }

  const downgraded = pickDowngradeLatency(requestedLatency, latencyScope);
  if (downgraded) {
    return downgraded;
  }

  return {
    status: 403,
    error: "ENTITLEMENT_LATENCY_DENIED",
    message: `Subscriber is not entitled to ${LATENCY_LABELS[requestedLatency]} latency.`,
  };
}

export function buildLatencyDowngrade(
  requestedLatency: LatencyScope,
  effectiveLatency: LatencyScope,
): LatencyDowngrade | undefined {
  if (requestedLatency === effectiveLatency) {
    return undefined;
  }

  return {
    requestedLatency,
    effectiveLatency,
    downgradeMessage: `Requested ${LATENCY_LABELS[requestedLatency]} latency is not entitled; returning ${LATENCY_LABELS[effectiveLatency]} data instead.`,
  };
}

export function evaluateEntitlements(
  request: PricingRequest,
  subscriber: Subscriber,
  instrument: Instrument,
  policy: EntitlementPolicy,
): EntitlementFailure | { effectiveLatency: LatencyScope; latencyDowngrade?: LatencyDowngrade } {
  if (!policy.asset_class_scope.includes(instrument.asset_class)) {
    return {
      status: 403,
      error: "ENTITLEMENT_ASSET_CLASS_DENIED",
      message: `Subscriber tier ${subscriber.tier} is not entitled to asset class ${instrument.asset_class}.`,
    };
  }

  if (!policy.region_scope.includes(subscriber.region)) {
    return {
      status: 403,
      error: "ENTITLEMENT_REGION_DENIED",
      message: `Subscriber region ${subscriber.region} is outside the entitled region scope.`,
    };
  }

  if (request.redistributionIntent) {
    if (!subscriber.redistribution_allowed || !policy.redistribution_scope) {
      return {
        status: 403,
        error: "ENTITLEMENT_REDISTRIBUTION_DENIED",
        message: "Subscriber is not entitled to redistribute this pricing data.",
      };
    }
  }

  const latencyResult = resolveEffectiveLatency(
    request.requestedLatency,
    policy.latency_scope,
  );

  if (isEntitlementFailure(latencyResult)) {
    return latencyResult;
  }

  if (latencyResult === "real_time" && !policy.latency_scope.includes("real_time")) {
    return {
      status: 403,
      error: "ENTITLEMENT_LATENCY_DENIED",
      message: "Real-time price data is not licensed for this subscriber.",
    };
  }

  return {
    effectiveLatency: latencyResult,
    latencyDowngrade: buildLatencyDowngrade(request.requestedLatency, latencyResult),
  };
}

function pickDowngradeLatency(
  requestedLatency: LatencyScope,
  latencyScope: LatencyScope[],
): LatencyScope | undefined {
  const requestedIndex = LATENCY_ORDER.indexOf(requestedLatency);

  for (let index = requestedIndex + 1; index < LATENCY_ORDER.length; index += 1) {
    const candidate = LATENCY_ORDER[index];
    if (latencyScope.includes(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

function isEntitlementFailure(
  value: LatencyScope | EntitlementFailure,
): value is EntitlementFailure {
  return typeof value === "object" && value !== null && "status" in value;
}

export function parseLatencyScope(value: string | undefined): LatencyScope | undefined {
  if (value === "real_time" || value === "delayed" || value === "eod") {
    return value;
  }

  return undefined;
}

export function parseRedistributionIntent(value: string | undefined): boolean {
  if (!value) {
    return false;
  }

  return value === "true" || value === "1";
}
