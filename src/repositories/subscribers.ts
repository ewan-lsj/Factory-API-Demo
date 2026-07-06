import { getSupabaseClient } from '../lib/supabase.js';
import type { Subscriber } from '../types/domain.js';

export async function findSubscriberById(subscriberId: string): Promise<Subscriber | null> {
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
