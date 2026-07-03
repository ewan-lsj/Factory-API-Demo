import type {
  EntitlementErrorCode,
  EntitlementResult,
  Entitlements,
  Instrument,
  PriceLatency,
  Subscriber,
} from "../types.js";

/** Latency tiers ordered from highest to lowest fidelity. */
export const LATENCY_ORDER: PriceLatency[] = ["real_time", "delayed", "eod"];

export function checkEntitlements(
  subscriber: Subscriber,
  instrument: Instrument,
  entitlements: Entitlements,
  requestedLatency: PriceLatency,
  redistribute: boolean,
): EntitlementResult {
  if (!entitlements.asset_class_scope.includes(instrument.asset_class)) {
    return {
      allowed: false,
      error: {
        code: "ENTITLEMENT_ASSET_CLASS_DENIED",
        message: `Subscriber tier '${subscriber.tier}' is not entitled to asset class '${instrument.asset_class}'.`,
      },
    };
  }

  if (!entitlements.region_scope.includes(subscriber.region)) {
    return {
      allowed: false,
      error: {
        code: "ENTITLEMENT_REGION_DENIED",
        message: `Subscriber region '${subscriber.region}' is not within entitled region scope.`,
      },
    };
  }

  if (redistribute) {
    if (
      !subscriber.redistribution_allowed ||
      !entitlements.redistribution_scope
    ) {
      return {
        allowed: false,
        error: {
          code: "ENTITLEMENT_REDISTRIBUTION_DENIED",
          message: "Subscriber is not entitled to redistribute this data.",
        },
      };
    }
  }

  const { latency_scope } = entitlements;

  if (latency_scope.includes(requestedLatency)) {
    return {
      allowed: true,
      effectiveLatency: requestedLatency,
      downgraded: false,
    };
  }

  const downgradeLatency = resolveDowngradeLatency(
    requestedLatency,
    latency_scope,
  );

  if (downgradeLatency) {
    return {
      allowed: true,
      effectiveLatency: downgradeLatency,
      downgraded: true,
      downgradeMessage: `Requested latency '${requestedLatency}' is not entitled. Serving '${downgradeLatency}' instead.`,
    };
  }

  return {
    allowed: false,
    error: {
      code: "ENTITLEMENT_LATENCY_DENIED",
      message: `Subscriber tier '${subscriber.tier}' is not entitled to latency '${requestedLatency}'.`,
    },
  };
}

/**
 * Find the next lower latency tier the subscriber is entitled to.
 * Never returns real_time unless it is explicitly in latency_scope.
 */
export function resolveDowngradeLatency(
  requested: PriceLatency,
  latencyScope: PriceLatency[],
): PriceLatency | undefined {
  const requestedIndex = LATENCY_ORDER.indexOf(requested);
  if (requestedIndex === -1) {
    return undefined;
  }

  for (let i = requestedIndex + 1; i < LATENCY_ORDER.length; i++) {
    const candidate = LATENCY_ORDER[i];
    if (latencyScope.includes(candidate)) {
      return candidate;
    }
  }

  return undefined;
}

export function isRealTimeEntitled(latencyScope: PriceLatency[]): boolean {
  return latencyScope.includes("real_time");
}

export function entitlementErrorStatus(code: EntitlementErrorCode): number {
  return 403;
}
