import type {
  Entitlement,
  EntitlementDecision,
  Instrument,
  Latency,
  Subscriber,
} from './types.js';

export const LATENCY_ORDER: Latency[] = ['real_time', 'delayed', 'eod'];

export interface EntitlementCheckInput {
  subscriber: Subscriber;
  instrument: Instrument;
  entitlement: Entitlement;
  requestedLatency: Latency;
  redistributionRequested: boolean;
  allowDowngrade?: boolean;
}

function latencyRank(latency: Latency): number {
  return LATENCY_ORDER.indexOf(latency);
}

function resolveServedLatency(
  requested: Latency,
  latencyScope: Latency[],
  allowDowngrade: boolean,
): Pick<EntitlementDecision, 'allowed' | 'servedLatency' | 'latencyDowngraded' | 'downgradeMessage' | 'code' | 'message'> {
  if (latencyScope.includes(requested)) {
    return { allowed: true, servedLatency: requested, latencyDowngraded: false };
  }

  if (!allowDowngrade) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_LATENCY_DENIED',
      message: `Requested latency '${requested}' is not entitled for this subscriber tier.`,
    };
  }

  const requestedRank = latencyRank(requested);
  const candidates = latencyScope
    .filter((latency) => latencyRank(latency) > requestedRank)
    .sort((a, b) => latencyRank(a) - latencyRank(b));

  if (candidates.length === 0) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_LATENCY_DENIED',
      message: `No entitled latency tier is available as a downgrade from '${requested}'.`,
    };
  }

  const servedLatency = candidates[0];
  return {
    allowed: true,
    servedLatency,
    latencyDowngraded: true,
    downgradeMessage: `Requested latency '${requested}' is not entitled; serving '${servedLatency}' instead.`,
  };
}

export function checkEntitlement(input: EntitlementCheckInput): EntitlementDecision {
  const {
    subscriber,
    instrument,
    entitlement,
    requestedLatency,
    redistributionRequested,
    allowDowngrade = false,
  } = input;

  if (!entitlement.asset_class_scope.includes(instrument.asset_class)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_ASSET_CLASS_DENIED',
      message: `Subscriber tier '${subscriber.tier}' is not entitled to asset class '${instrument.asset_class}'.`,
    };
  }

  if (!entitlement.region_scope.includes(subscriber.region)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_REGION_DENIED',
      message: `Subscriber region '${subscriber.region}' is not entitled for tier '${subscriber.tier}'.`,
    };
  }

  if (redistributionRequested && !(subscriber.redistribution_allowed && entitlement.redistribution_scope)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_REDISTRIBUTION_DENIED',
      message: 'Redistribution is not permitted for this subscriber and tier.',
    };
  }

  const latencyDecision = resolveServedLatency(requestedLatency, entitlement.latency_scope, allowDowngrade);
  if (!latencyDecision.allowed) {
    return {
      allowed: false,
      code: latencyDecision.code ?? 'ENTITLEMENT_LATENCY_DENIED',
      message:
        latencyDecision.message ??
        `Subscriber tier '${subscriber.tier}' is not entitled to latency '${requestedLatency}'.`,
    };
  }

  if (latencyDecision.servedLatency === 'real_time' && !entitlement.latency_scope.includes('real_time')) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_LATENCY_DENIED',
      message: 'Real-time data cannot be served to this subscriber.',
    };
  }

  return {
    allowed: true,
    servedLatency: latencyDecision.servedLatency,
    latencyDowngraded: latencyDecision.latencyDowngraded ?? false,
    downgradeMessage: latencyDecision.downgradeMessage,
  };
}

export function checkReferenceEntitlement(
  input: Omit<EntitlementCheckInput, 'requestedLatency' | 'allowDowngrade'>,
): EntitlementDecision {
  const { subscriber, instrument, entitlement, redistributionRequested } = input;

  if (!entitlement.asset_class_scope.includes(instrument.asset_class)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_ASSET_CLASS_DENIED',
      message: `Subscriber tier '${subscriber.tier}' is not entitled to asset class '${instrument.asset_class}'.`,
    };
  }

  if (!entitlement.region_scope.includes(subscriber.region)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_REGION_DENIED',
      message: `Subscriber region '${subscriber.region}' is not entitled for tier '${subscriber.tier}'.`,
    };
  }

  if (redistributionRequested && !(subscriber.redistribution_allowed && entitlement.redistribution_scope)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_REDISTRIBUTION_DENIED',
      message: 'Redistribution is not permitted for this subscriber and tier.',
    };
  }

  return { allowed: true };
}

export function isValidLatency(value: string): value is Latency {
  return value === 'real_time' || value === 'delayed' || value === 'eod';
}
