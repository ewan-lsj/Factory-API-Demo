import { describe, expect, it } from 'vitest';
import { evaluateEntitlements } from '../../src/services/entitlements.js';
import type { Entitlement, Instrument, Subscriber } from '../../src/types/domain.js';

const realTimeSubscriber: Subscriber = {
  id: '00000000-0000-0000-0000-000000000101',
  name: 'Global Quant Feeds',
  tier: 'real_time',
  region: 'AMER',
  redistribution_allowed: true,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const delayedSubscriber: Subscriber = {
  id: '00000000-0000-0000-0000-000000000105',
  name: 'NorthStar Analytics',
  tier: 'delayed_15min',
  region: 'AMER',
  redistribution_allowed: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const apacDelayedSubscriber: Subscriber = {
  id: '00000000-0000-0000-0000-000000000107',
  name: 'Kyoto Research Terminal',
  tier: 'delayed_15min',
  region: 'APAC',
  redistribution_allowed: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const eodSubscriber: Subscriber = {
  id: '00000000-0000-0000-0000-000000000110',
  name: 'Meadow Retail Terminal',
  tier: 'end_of_day',
  region: 'EMEA',
  redistribution_allowed: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const equityInstrument: Instrument = {
  id: '00000000-0000-0000-0000-000000000201',
  ticker: 'VOD.L',
  name: 'Vodafone Group PLC',
  asset_class: 'equity',
  exchange: 'XLON',
  country: 'GB',
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const indexInstrument: Instrument = {
  id: '00000000-0000-0000-0000-000000000220',
  ticker: 'FTSE100',
  name: 'FTSE 100',
  asset_class: 'index',
  exchange: 'XLON',
  country: 'GB',
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const realTimeEntitlement: Entitlement = {
  subscriber_tier: 'real_time',
  asset_class_scope: ['equity', 'fixed_income', 'fx', 'index'],
  latency_scope: ['real_time', 'delayed', 'eod'],
  region_scope: ['AMER', 'EMEA', 'APAC'],
  redistribution_scope: true,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const delayedEntitlement: Entitlement = {
  subscriber_tier: 'delayed_15min',
  asset_class_scope: ['equity', 'fixed_income', 'fx'],
  latency_scope: ['delayed', 'eod'],
  region_scope: ['AMER', 'EMEA'],
  redistribution_scope: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

const eodEntitlement: Entitlement = {
  subscriber_tier: 'end_of_day',
  asset_class_scope: ['equity'],
  latency_scope: ['eod'],
  region_scope: ['EMEA'],
  redistribution_scope: false,
  created_at: '2026-07-02T23:04:05.013601+00:00',
};

describe('evaluateEntitlements', () => {
  it('allows real-time subscriber access to equity real_time prices', () => {
    const decision = evaluateEntitlements({
      subscriber: realTimeSubscriber,
      instrument: equityInstrument,
      entitlement: realTimeEntitlement,
      requestedPriceType: 'real_time',
      redistributionRequested: false,
    });

    expect(decision.allowed).toBe(true);
  });

  it('denies delayed subscriber for real_time latency', () => {
    const decision = evaluateEntitlements({
      subscriber: delayedSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedPriceType: 'real_time',
      redistributionRequested: false,
    });

    expect(decision).toEqual({
      allowed: false,
      code: 'ENTITLEMENT_LATENCY_DENIED',
      message: "Subscriber tier 'delayed_15min' is not entitled to latency 'real_time'.",
    });
  });

  it('denies delayed subscriber for index asset class', () => {
    const decision = evaluateEntitlements({
      subscriber: delayedSubscriber,
      instrument: indexInstrument,
      entitlement: delayedEntitlement,
      requestedPriceType: 'delayed',
      redistributionRequested: false,
    });

    expect(decision).toEqual({
      allowed: false,
      code: 'ENTITLEMENT_ASSET_CLASS_DENIED',
      message: "Subscriber tier 'delayed_15min' is not entitled to asset class 'index'.",
    });
  });

  it('denies APAC delayed subscriber by region', () => {
    const decision = evaluateEntitlements({
      subscriber: apacDelayedSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedPriceType: 'delayed',
      redistributionRequested: false,
    });

    expect(decision).toEqual({
      allowed: false,
      code: 'ENTITLEMENT_REGION_DENIED',
      message: "Subscriber region 'APAC' is not entitled for tier 'delayed_15min'.",
    });
  });

  it('denies end-of-day subscriber for non-eod latency', () => {
    const decision = evaluateEntitlements({
      subscriber: eodSubscriber,
      instrument: equityInstrument,
      entitlement: eodEntitlement,
      requestedPriceType: 'delayed',
      redistributionRequested: false,
    });

    expect(decision.code).toBe('ENTITLEMENT_LATENCY_DENIED');
  });

  it('denies redistribution unless subscriber and entitlement allow it', () => {
    const decision = evaluateEntitlements({
      subscriber: delayedSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedPriceType: 'delayed',
      redistributionRequested: true,
    });

    expect(decision).toEqual({
      allowed: false,
      code: 'ENTITLEMENT_REDISTRIBUTION_DENIED',
      message: 'Redistribution is not permitted for this subscriber and tier.',
    });
  });
});
