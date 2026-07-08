import { recordInstrumentPricingAccess } from '../audit/usage-audit.js';
import { buildCacheKey, pricingCache } from '../cache/ttl-cache.js';
import {
  getEntitlementByTier,
  getInstrumentByTicker,
  getPriceForInstrumentLatency,
  getSubscriber,
} from '../db/market-data-repository.js';
import { checkEntitlement, isValidLatency } from '../entitlements/check-entitlement.js';
import type { EntitlementErrorCode, Latency, PricingSuccessBody } from '../entitlements/types.js';
import {
  auditWriteFailed,
  instrumentNotFound,
  priceNotFound,
  subscriberNotFound,
} from '../errors/api-errors.js';

export interface PricingRequest {
  subscriberId: string;
  ticker: string;
  requestedLatency: Latency;
  redistribution: boolean;
  allowDowngrade: boolean;
}

export type PricingResult =
  | { status: 'success'; body: PricingSuccessBody }
  | { status: 'forbidden'; body: { error: EntitlementErrorCode; message: string } }
  | { status: 'not_found'; body: { error: string; message: string } }
  | { status: 'audit_failure'; body: { error: string; message: string } };

function pricingEndpoint(ticker: string): string {
  return `/api/v1/pricing/instruments/${ticker}/prices`;
}

export async function getInstrumentPrice(request: PricingRequest): Promise<PricingResult> {
  const { subscriberId, ticker, requestedLatency, redistribution, allowDowngrade } = request;
  const endpoint = pricingEndpoint(ticker);

  const subscriber = await getSubscriber(subscriberId);
  if (!subscriber) {
    return { status: 'not_found', body: subscriberNotFound(subscriberId) };
  }

  const instrument = await getInstrumentByTicker(ticker);
  if (!instrument) {
    return { status: 'not_found', body: instrumentNotFound(ticker) };
  }

  const entitlement = await getEntitlementByTier(subscriber.tier);
  if (!entitlement) {
    return {
      status: 'forbidden',
      body: {
        error: 'ENTITLEMENT_LATENCY_DENIED',
        message: `No entitlement policy found for tier '${subscriber.tier}'.`,
      },
    };
  }

  const decision = checkEntitlement({
    subscriber,
    instrument,
    entitlement,
    requestedLatency,
    redistributionRequested: redistribution,
    allowDowngrade,
  });

  const servedLatency = decision.servedLatency ?? requestedLatency;
  const cacheKey = buildCacheKey({
    endpoint,
    subscriberId,
    subscriberTier: subscriber.tier,
    ticker,
    requestedLatency,
    servedLatency,
    redistribution,
  });

  const cached = pricingCache.get(cacheKey);
  if (cached) {
    if (cached.kind === 'success') {
      return { status: 'success', body: cached.body };
    }
    return { status: 'forbidden', body: cached.body as { error: EntitlementErrorCode; message: string } };
  }

  if (!decision.allowed) {
    try {
      await recordInstrumentPricingAccess({
        subscriberId,
        endpoint,
        instrumentId: instrument.id,
        licensedUse: false,
      });
    } catch {
      // Denied responses are still returned when audit write fails.
    }

    const errorBody = {
      error: decision.code!,
      message: decision.message!,
    };
    pricingCache.setEntitlementError(cacheKey, errorBody);
    return { status: 'forbidden', body: errorBody };
  }

  const price = await getPriceForInstrumentLatency(instrument.id, servedLatency);
  if (!price) {
    return { status: 'not_found', body: priceNotFound(ticker, servedLatency) };
  }

  const licensedUse = !decision.latencyDowngraded;
  try {
    await recordInstrumentPricingAccess({
      subscriberId,
      endpoint,
      instrumentId: instrument.id,
      licensedUse,
    });
  } catch {
    return { status: 'audit_failure', body: auditWriteFailed() };
  }

  const successBody: PricingSuccessBody = {
    instrument: {
      ticker: instrument.ticker,
      name: instrument.name,
      asset_class: instrument.asset_class,
      exchange: instrument.exchange,
      country: instrument.country,
    },
    price: {
      value: price.price,
      currency: price.currency,
      price_type: price.price_type,
      as_of_timestamp: price.as_of_timestamp,
    },
    entitlement: {
      subscriber_id: subscriber.id,
      subscriber_tier: subscriber.tier,
      requested_latency: requestedLatency,
      served_latency: servedLatency,
      redistribution_intent: redistribution,
    },
    latency_downgraded: decision.latencyDowngraded ?? false,
    ...(decision.latencyDowngraded && allowDowngrade && decision.downgradeMessage
      ? { downgrade_message: decision.downgradeMessage }
      : {}),
  };

  pricingCache.setSuccess(cacheKey, successBody, servedLatency);
  return { status: 'success', body: successBody };
}

export function parseLatency(value: string | undefined): Latency | null {
  if (!value) {
    return null;
  }
  return isValidLatency(value) ? value : null;
}

export function parseBooleanFlag(value: string | undefined, defaultValue = false): boolean {
  if (value === undefined) {
    return defaultValue;
  }
  return value === 'true' || value === '1';
}
