import { describe, expect, it } from 'vitest';
import { checkEntitlement } from '../src/entitlements/check-entitlement.js';
import type { Entitlement, Instrument, Subscriber } from '../src/entitlements/types.js';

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

const redistributionSubscriber: Subscriber = {
  id: '00000000-0000-0000-0000-000000000109',
  name: 'Equinox Advisory Tools',
  tier: 'delayed_15min',
  region: 'AMER',
  redistribution_allowed: true,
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
  ticker: 'DAX',
  name: 'DAX Index',
  asset_class: 'index',
  exchange: 'XETR',
  country: 'DE',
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

describe('checkEntitlement', () => {
  it('allows real-time subscriber access to real_time, delayed, and eod', () => {
    for (const latency of ['real_time', 'delayed', 'eod'] as const) {
      const decision = checkEntitlement({
        subscriber: realTimeSubscriber,
        instrument: equityInstrument,
        entitlement: realTimeEntitlement,
        requestedLatency: latency,
        redistributionRequested: false,
      });
      expect(decision.allowed).toBe(true);
      expect(decision.servedLatency).toBe(latency);
    }
  });

  it('denies delayed subscriber for real_time latency without downgrade', () => {
    const decision = checkEntitlement({
      subscriber: delayedSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedLatency: 'real_time',
      redistributionRequested: false,
      allowDowngrade: false,
    });

    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe('ENTITLEMENT_LATENCY_DENIED');
  });

  it('downgrades delayed subscriber from real_time to delayed when allowed', () => {
    const decision = checkEntitlement({
      subscriber: delayedSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedLatency: 'real_time',
      redistributionRequested: false,
      allowDowngrade: true,
    });

    expect(decision.allowed).toBe(true);
    expect(decision.servedLatency).toBe('delayed');
    expect(decision.latencyDowngraded).toBe(true);
    expect(decision.servedLatency).not.toBe('real_time');
  });

  it('denies end-of-day subscriber for real_time and delayed', () => {
    for (const latency of ['real_time', 'delayed'] as const) {
      const decision = checkEntitlement({
        subscriber: eodSubscriber,
        instrument: equityInstrument,
        entitlement: eodEntitlement,
        requestedLatency: latency,
        redistributionRequested: false,
      });
      expect(decision.allowed).toBe(false);
      expect(decision.code).toBe('ENTITLEMENT_LATENCY_DENIED');
    }
  });

  it('denies APAC delayed subscriber by region', () => {
    const decision = checkEntitlement({
      subscriber: apacDelayedSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedLatency: 'delayed',
      redistributionRequested: false,
    });

    expect(decision.code).toBe('ENTITLEMENT_REGION_DENIED');
  });

  it('denies redistribution when entitlement redistribution_scope is false', () => {
    const decision = checkEntitlement({
      subscriber: redistributionSubscriber,
      instrument: equityInstrument,
      entitlement: delayedEntitlement,
      requestedLatency: 'delayed',
      redistributionRequested: true,
    });

    expect(decision.code).toBe('ENTITLEMENT_REDISTRIBUTION_DENIED');
  });

  it('denies index asset class for delayed subscriber', () => {
    const decision = checkEntitlement({
      subscriber: delayedSubscriber,
      instrument: indexInstrument,
      entitlement: delayedEntitlement,
      requestedLatency: 'delayed',
      redistributionRequested: false,
    });

    expect(decision.code).toBe('ENTITLEMENT_ASSET_CLASS_DENIED');
  });
});
