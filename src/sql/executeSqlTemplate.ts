import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSqlTemplate, type SqlTemplateName } from "./loadSqlTemplate.js";

export type SubscriberRow = {
  id: string;
  name: string;
  tier: "real_time" | "delayed_15min" | "end_of_day";
  region: "AMER" | "EMEA" | "APAC";
  redistribution_allowed: boolean;
  created_at: string;
};

export type EntitlementRow = {
  subscriber_tier: "real_time" | "delayed_15min" | "end_of_day";
  asset_class_scope: string[];
  latency_scope: ("real_time" | "delayed" | "eod")[];
  region_scope: ("AMER" | "EMEA" | "APAC")[];
  redistribution_scope: boolean;
  created_at: string;
};

export type InstrumentPriceRow = {
  instrument_id: string;
  ticker: string;
  instrument_name: string;
  asset_class: "equity" | "fixed_income" | "fx" | "index";
  exchange: string;
  country: string;
  price_id: string;
  price: string;
  currency: string;
  price_type: "real_time" | "delayed" | "eod";
  as_of_timestamp: string;
};

export type AuditLogRow = {
  id: string;
  subscriber_id: string;
  endpoint: string;
  instrument_id: string;
  licensed_use: boolean;
  accessed_at: string;
};

type TemplateParams = {
  "get-subscriber": { subscriberId: string };
  "get-entitlement": { subscriberTier: SubscriberRow["tier"] };
  "get-instrument-price": {
    ticker: string;
    priceType: "real_time" | "delayed" | "eod";
  };
  "insert-usage-audit-log": {
    subscriberId: string;
    endpoint: string;
    instrumentId: string;
    licensedUse: boolean;
  };
};

function ensureTemplate(name: SqlTemplateName): void {
  loadSqlTemplate(name);
}

export async function executeSqlTemplate<N extends SqlTemplateName>(
  supabase: SupabaseClient,
  name: N,
  params: TemplateParams[N],
): Promise<unknown> {
  ensureTemplate(name);

  switch (name) {
    case "get-subscriber": {
      const { subscriberId } = params as TemplateParams["get-subscriber"];
      const { data, error } = await supabase
        .from("subscribers")
        .select("id, name, tier, region, redistribution_allowed, created_at")
        .eq("id", subscriberId)
        .maybeSingle();
      if (error) throw error;
      return data as SubscriberRow | null;
    }
    case "get-entitlement": {
      const { subscriberTier } = params as TemplateParams["get-entitlement"];
      const { data, error } = await supabase
        .from("entitlements")
        .select(
          "subscriber_tier, asset_class_scope, latency_scope, region_scope, redistribution_scope, created_at",
        )
        .eq("subscriber_tier", subscriberTier)
        .maybeSingle();
      if (error) throw error;
      return data as EntitlementRow | null;
    }
    case "get-instrument-price": {
      const { ticker, priceType } =
        params as TemplateParams["get-instrument-price"];
      const { data, error } = await supabase
        .from("instruments")
        .select(
          `
          id,
          ticker,
          name,
          asset_class,
          exchange,
          country,
          prices!inner (
            id,
            price,
            currency,
            price_type,
            as_of_timestamp
          )
        `,
        )
        .eq("ticker", ticker)
        .eq("prices.price_type", priceType)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const prices = data.prices as Array<{
        id: string;
        price: string;
        currency: string;
        price_type: "real_time" | "delayed" | "eod";
        as_of_timestamp: string;
      }>;
      const price = prices[0];
      if (!price) return null;
      return {
        instrument_id: data.id,
        ticker: data.ticker,
        instrument_name: data.name,
        asset_class: data.asset_class,
        exchange: data.exchange,
        country: data.country,
        price_id: price.id,
        price: price.price,
        currency: price.currency,
        price_type: price.price_type,
        as_of_timestamp: price.as_of_timestamp,
      } satisfies InstrumentPriceRow;
    }
    case "insert-usage-audit-log": {
      const { subscriberId, endpoint, instrumentId, licensedUse } =
        params as TemplateParams["insert-usage-audit-log"];
      const { data, error } = await supabase
        .from("usage_audit_log")
        .insert({
          subscriber_id: subscriberId,
          endpoint,
          instrument_id: instrumentId,
          licensed_use: licensedUse,
          accessed_at: new Date().toISOString(),
        })
        .select("id, subscriber_id, endpoint, instrument_id, licensed_use, accessed_at")
        .single();
      if (error) throw error;
      return data as AuditLogRow;
    }
    default:
      throw new Error(`Unsupported SQL template: ${name}`);
  }
}
