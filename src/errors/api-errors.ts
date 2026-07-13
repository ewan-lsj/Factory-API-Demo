import type { EntitlementErrorCode } from '../entitlements/types.js';

export interface ApiErrorBody {
  error: string;
  message: string;
}

export function missingSubscriberId(): ApiErrorBody {
  return {
    error: 'MISSING_SUBSCRIBER_ID',
    message: 'Query parameter subscriber_id or header x-subscriber-id is required.',
  };
}

export function invalidLatency(): ApiErrorBody {
  return {
    error: 'INVALID_LATENCY',
    message: 'Query parameter latency must be one of: real_time, delayed, eod.',
  };
}

export function auditWriteFailed(): ApiErrorBody {
  return {
    error: 'AUDIT_WRITE_FAILED',
    message: 'Licensed pricing data cannot be returned because audit logging failed.',
  };
}

export function priceNotFound(ticker: string, latency: string): ApiErrorBody {
  return {
    error: 'PRICE_NOT_FOUND',
    message: `No ${latency} price found for instrument '${ticker}'.`,
  };
}

export function subscriberNotFound(subscriberId: string): ApiErrorBody {
  return {
    error: 'SUBSCRIBER_NOT_FOUND',
    message: `Subscriber '${subscriberId}' was not found.`,
  };
}

export function instrumentNotFound(ticker: string): ApiErrorBody {
  return {
    error: 'INSTRUMENT_NOT_FOUND',
    message: `Instrument '${ticker}' was not found.`,
  };
}

export function entitlementPolicyMissing(tier: string): { error: EntitlementErrorCode; message: string } {
  return {
    error: 'ENTITLEMENT_POLICY_NOT_FOUND',
    message: `No entitlement policy found for tier '${tier}'.`,
  };
}
