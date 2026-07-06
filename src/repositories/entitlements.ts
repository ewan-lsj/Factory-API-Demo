import { getSupabaseClient } from '../lib/supabase.js';
import type { Entitlement, SubscriberTier } from '../types/domain.js';

export async function findEntitlementByTier(tier: SubscriberTier): Promise<Entitlement | null> {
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
