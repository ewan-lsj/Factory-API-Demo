import type {
  Entitlement,
  EntitlementDecision,
  Instrument,
  PriceType,
  Subscriber,
} from '../types/domain.js';

export interface EntitlementCheckInput {
  subscriber: Subscriber;
  instrument: Instrument;
  entitlement: Entitlement;
  requestedPriceType: PriceType;
  redistributionRequested: boolean;
}

export function evaluateEntitlements(input: EntitlementCheckInput): EntitlementDecision {
  const { subscriber, instrument, entitlement, requestedPriceType, redistributionRequested } = input;

  if (!entitlement.asset_class_scope.includes(instrument.asset_class)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_ASSET_CLASS_DENIED',
      message: `Subscriber tier '${subscriber.tier}' is not entitled to asset class '${instrument.asset_class}'.`,
    };
  }

  if (!entitlement.latency_scope.includes(requestedPriceType)) {
    return {
      allowed: false,
      code: 'ENTITLEMENT_LATENCY_DENIED',
      message: `Subscriber tier '${subscriber.tier}' is not entitled to latency '${requestedPriceType}'.`,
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

export function isValidPriceType(value: string): value is PriceType {
  return value === 'real_time' || value === 'delayed' || value === 'eod';
}
