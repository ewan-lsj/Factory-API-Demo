import {
  getEntitlementByTier,
  getInstrumentByTicker,
  getSubscriber,
} from '../db/market-data-repository.js';
import { checkReferenceEntitlement } from '../entitlements/check-entitlement.js';
import type { EntitlementErrorCode } from '../entitlements/types.js';
import {
  instrumentNotFound,
  subscriberNotFound,
} from '../errors/api-errors.js';

export interface ReferenceRequest {
  subscriberId: string;
  ticker: string;
  redistribution: boolean;
}

export interface ReferenceSuccessBody {
  instrument: {
    ticker: string;
    name: string;
    asset_class: string;
    exchange: string;
    country: string;
  };
  entitlement: {
    subscriber_id: string;
    subscriber_tier: string;
    redistribution_intent: boolean;
  };
}

export type ReferenceResult =
  | { status: 'success'; body: ReferenceSuccessBody }
  | { status: 'forbidden'; body: { error: EntitlementErrorCode; message: string } }
  | { status: 'not_found'; body: { error: string; message: string } };

export async function getInstrumentReference(request: ReferenceRequest): Promise<ReferenceResult> {
  const { subscriberId, ticker, redistribution } = request;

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

  const decision = checkReferenceEntitlement({
    subscriber,
    instrument,
    entitlement,
    redistributionRequested: redistribution,
  });

  if (!decision.allowed) {
    return {
      status: 'forbidden',
      body: {
        error: decision.code!,
        message: decision.message!,
      },
    };
  }

  return {
    status: 'success',
    body: {
      instrument: {
        ticker: instrument.ticker,
        name: instrument.name,
        asset_class: instrument.asset_class,
        exchange: instrument.exchange,
        country: instrument.country,
      },
      entitlement: {
        subscriber_id: subscriber.id,
        subscriber_tier: subscriber.tier,
        redistribution_intent: redistribution,
      },
    },
  };
}
