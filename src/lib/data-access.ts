import { getSupabaseClient } from "./supabase.js";
import { executeSqlTemplate } from "./sql-templates.js";
import type {
  Entitlements,
  Instrument,
  PriceLatency,
  PriceRow,
  Subscriber,
  SubscriberTier,
} from "../types.js";

export async function loadSubscriber(
  subscriberId: string,
): Promise<Subscriber | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("subscribers")
    .select("id, name, tier, region, redistribution_allowed")
    .eq("id", subscriberId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as Subscriber;
}

export async function loadInstrumentByTicker(
  ticker: string,
): Promise<Instrument | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("instruments")
    .select("id, ticker, name, asset_class, exchange, country")
    .eq("ticker", ticker)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as Instrument;
}

export async function loadEntitlements(
  tier: SubscriberTier,
): Promise<Entitlements | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("entitlements")
    .select(
      "subscriber_tier, asset_class_scope, latency_scope, region_scope, redistribution_scope",
    )
    .eq("subscriber_tier", tier)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as Entitlements;
}

export async function fetchInstrumentPrice(
  ticker: string,
  priceType: PriceLatency,
): Promise<PriceRow | null> {
  const rows = await executeSqlTemplate<PriceRow>("get_instrument_price", [
    ticker,
    priceType,
  ]);

  return rows[0] ?? null;
}
