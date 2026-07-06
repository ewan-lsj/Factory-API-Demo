import { getSupabaseClient } from '../lib/supabase.js';
import type { Instrument } from '../types/domain.js';

export async function findInstrumentByTicker(ticker: string): Promise<Instrument | null> {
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
