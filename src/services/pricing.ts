import { findEntitlementByTier } from '../repositories/entitlements.js';
import { findInstrumentByTicker } from '../repositories/instruments.js';
import { findPriceByInstrumentAndType } from '../repositories/prices.js';
import { findSubscriberById } from '../repositories/subscribers.js';
import { recordInstrumentPricingAccess } from '../services/audit.js';
import { buildCacheKey, pricingCache } from '../services/cache.js';
import { evaluateEntitlements, isValidPriceType } from '../services/entitlements.js';
import type {
  EntitlementErrorResponse,
  PriceType,
  PricingSuccessResponse,
} from '../types/domain.js';

export interface PricingRequest {
  subscriberId: string;
  ticker: string;
  priceType: PriceType;
  redistribution: boolean;
}

export type PricingResult =
  | { status: 'success'; body: PricingSuccessResponse }
  | { status: 'forbidden'; body: EntitlementErrorResponse }
  | { status: 'not_found'; body: EntitlementErrorResponse }
  | { status: 'bad_request'; body: { error: string; message: string } }
  | { status: 'audit_failure'; body: { error: string; message: string } }
  | { status: 'price_not_found'; body: { error: string; message: string } };

function endpointForTicker(ticker: string): string {
  return `/api/v1/pricing/instruments/${ticker}/prices`;
}

export async function getInstrumentPrice(request: PricingRequest): Promise<PricingResult> {
  const { subscriberId, ticker, priceType, redistribution } = request;
  const endpoint = endpointForTicker(ticker);

  const subscriber = await findSubscriberById(subscriberId);
  if (!subscriber) {
    return {
      status: 'not_found',
      body: {
        error: 'SUBSCRIBER_NOT_FOUND',
        message: `Subscriber '${subscriberId}' was not found.`,
      },
    };
  }

  const cacheKey = buildCacheKey({
    subscriberId,
    subscriberTier: subscriber.tier,
    ticker,
    priceType,
    redistribution,
  });

  const cached = pricingCache.get(cacheKey);
  if (cached) {
    if ('price' in cached) {
      return { status: 'success', body: cached };
    }
    return { status: 'forbidden', body: cached };
  }

  const instrument = await findInstrumentByTicker(ticker);
  if (!instrument) {
    return {
      status: 'not_found',
      body: {
        error: 'INSTRUMENT_NOT_FOUND',
        message: `Instrument '${ticker}' was not found.`,
      },
    };
  }

  const entitlement = await findEntitlementByTier(subscriber.tier);
  if (!entitlement) {
    return {
      status: 'forbidden',
      body: {
        error: 'ENTITLEMENT_LATENCY_DENIED',
        message: `No entitlement policy found for tier '${subscriber.tier}'.`,
      },
    };
  }

  const decision = evaluateEntitlements({
    subscriber,
    instrument,
    entitlement,
    requestedPriceType: priceType,
    redistributionRequested: redistribution,
  });

  if (!decision.allowed) {
    try {
      await recordInstrumentPricingAccess({
        subscriberId,
        endpoint,
        instrumentId: instrument.id,
        licensedUse: false,
      });
    } catch {
      // Audit failures on denied access should not block the denial response.
    }

    const errorBody: EntitlementErrorResponse = {
      error: decision.code!,
      message: decision.message!,
    };
    pricingCache.setEntitlementError(cacheKey, errorBody);
    return { status: 'forbidden', body: errorBody };
  }

  const price = await findPriceByInstrumentAndType(instrument.id, priceType);
  if (!price) {
    return {
      status: 'price_not_found',
      body: {
        error: 'PRICE_NOT_FOUND',
        message: `No ${priceType} price found for instrument '${ticker}'.`,
      },
    };
  }

  try {
    await recordInstrumentPricingAccess({
      subscriberId,
      endpoint,
      instrumentId: instrument.id,
      licensedUse: true,
    });
  } catch {
    return {
      status: 'audit_failure',
      body: {
        error: 'AUDIT_WRITE_FAILED',
        message: 'Licensed pricing data cannot be returned because audit logging failed.',
      },
    };
  }

  const successBody: PricingSuccessResponse = {
    ticker: instrument.ticker,
    instrument_id: instrument.id,
    price_type: price.price_type,
    price: price.price,
    currency: price.currency,
    as_of_timestamp: price.as_of_timestamp,
    subscriber_tier: subscriber.tier,
    redistribution,
  };

  pricingCache.setSuccess(cacheKey, successBody, priceType);
  return { status: 'success', body: successBody };
}

export function parsePriceType(value: string | undefined): PriceType | null {
  if (!value) {
    return null;
  }
  return isValidPriceType(value) ? value : null;
}

export function parseRedistribution(value: string | undefined): boolean {
  if (value === undefined) {
    return false;
  }
  return value === 'true' || value === '1';
}
