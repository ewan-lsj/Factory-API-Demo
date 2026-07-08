import { getSupabaseClient } from './supabase.js';
import type { Entitlement, Instrument, Latency, Price, Subscriber, SubscriberTier, UsageAuditEntry } from '../entitlements/types.js';

export async function getSubscriber(subscriberId: string): Promise<Subscriber | null> {
  const { data, error } = await getSupabaseClient()
    .from('subscribers')
    .select('id, name, tier, region, redistribution_allowed, created_at')
    .eq('id', subscriberId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load subscriber: ${error.message}`);
  }

  return data as Subscriber | null;
}

export async function getInstrumentByTicker(ticker: string): Promise<Instrument | null> {
  const { data, error } = await getSupabaseClient()
    .from('instruments')
    .select('id, ticker, name, asset_class, exchange, country, created_at')
    .eq('ticker', ticker)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load instrument: ${error.message}`);
  }

  return data as Instrument | null;
}

export async function getEntitlementByTier(tier: SubscriberTier): Promise<Entitlement | null> {
  const { data, error } = await getSupabaseClient()
    .from('entitlements')
    .select('subscriber_tier, asset_class_scope, latency_scope, region_scope, redistribution_scope, created_at')
    .eq('subscriber_tier', tier)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load entitlement: ${error.message}`);
  }

  return data as Entitlement | null;
}

export async function getPriceForInstrumentLatency(
  instrumentId: string,
  latency: Latency,
): Promise<Price | null> {
  const { data, error } = await getSupabaseClient()
    .from('prices')
    .select('id, instrument_id, price, currency, price_type, as_of_timestamp, created_at')
    .eq('instrument_id', instrumentId)
    .eq('price_type', latency)
    .order('as_of_timestamp', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load price: ${error.message}`);
  }

  return data as Price | null;
}

export interface AuditWriteInput {
  subscriberId: string;
  endpoint: string;
  instrumentId: string;
  licensedUse: boolean;
}

export async function insertUsageAuditLog(input: AuditWriteInput): Promise<UsageAuditEntry> {
  const { data, error } = await getSupabaseClient()
    .from('usage_audit_log')
    .insert({
      subscriber_id: input.subscriberId,
      endpoint: input.endpoint,
      instrument_id: input.instrumentId,
      licensed_use: input.licensedUse,
    })
    .select('id, subscriber_id, endpoint, instrument_id, accessed_at, licensed_use')
    .single();

  if (error) {
    throw new Error(`Failed to write usage audit log: ${error.message}`);
  }

  return data as UsageAuditEntry;
}

export async function countUsageAuditLog(): Promise<number> {
  const { count, error } = await getSupabaseClient()
    .from('usage_audit_log')
    .select('id', { count: 'exact', head: true });

  if (error) {
    throw new Error(`Failed to count usage audit log: ${error.message}`);
  }

  return count ?? 0;
}
