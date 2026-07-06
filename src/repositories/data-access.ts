import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Entitlement,
  Instrument,
  Latency,
  Price,
  Subscriber,
} from "../types.js";

/**
 * Data-access layer implementing the canonical SQL templates in /sql-templates.
 * Handlers must not contain raw SQL; queries are expressed here via typed Supabase calls.
 */
export class DataAccessRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async getSubscriberById(subscriberId: string): Promise<Subscriber | null> {
    const { data, error } = await this.supabase
      .from("subscribers")
      .select("id, name, tier, region, redistribution_allowed")
      .eq("id", subscriberId)
      .maybeSingle();

    if (error) throw new Error(`Failed to load subscriber: ${error.message}`);
    return data as Subscriber | null;
  }

  async getInstrumentByTicker(ticker: string): Promise<Instrument | null> {
    const { data, error } = await this.supabase
      .from("instruments")
      .select("id, ticker, name, asset_class, exchange, country")
      .eq("ticker", ticker.toUpperCase())
      .maybeSingle();

    if (error) throw new Error(`Failed to load instrument: ${error.message}`);
    return data as Instrument | null;
  }

  async getEntitlementByTier(tier: Subscriber["tier"]): Promise<Entitlement | null> {
    const { data, error } = await this.supabase
      .from("entitlements")
      .select(
        "subscriber_tier, asset_class_scope, latency_scope, region_scope, redistribution_scope",
      )
      .eq("subscriber_tier", tier)
      .maybeSingle();

    if (error) throw new Error(`Failed to load entitlement: ${error.message}`);
    return data as Entitlement | null;
  }

  async getInstrumentPrice(
    instrumentId: string,
    latency: Latency,
  ): Promise<Price | null> {
    const { data, error } = await this.supabase
      .from("prices")
      .select("id, instrument_id, price, currency, price_type, as_of_timestamp")
      .eq("instrument_id", instrumentId)
      .eq("price_type", latency)
      .order("as_of_timestamp", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(`Failed to load price: ${error.message}`);
    return data as Price | null;
  }

  async countAuditRows(subscriberId: string, instrumentId: string): Promise<number> {
    const { data, error } = await this.supabase
      .from("usage_audit_log")
      .select("id")
      .eq("subscriber_id", subscriberId)
      .eq("instrument_id", instrumentId);

    if (error) {
      throw new Error(
        `Failed to count audit rows: ${error.message || JSON.stringify(error)}`,
      );
    }
    return data?.length ?? 0;
  }
}
