import { getSupabaseClient } from '../lib/supabase.js';
import type { Price, PriceType } from '../types/domain.js';

export async function findPriceByInstrumentAndType(
  instrumentId: string,
  priceType: PriceType,
): Promise<Price | null> {
  const { data, error } = await getSupabaseClient()
    .from('prices')
    .select('id, instrument_id, price, currency, price_type, as_of_timestamp, created_at')
    .eq('instrument_id', instrumentId)
    .eq('price_type', priceType)
    .order('as_of_timestamp', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load price: ${error.message}`);
  }

  return data as Price | null;
}
