import "dotenv/config";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { getSupabaseClient } from "../src/lib/supabase.js";
import {
  getInstrumentPrice,
  resetPricingCacheForTests,
} from "../src/services/getInstrumentPrice.js";
import { pricingEndpointForTicker } from "../src/audit/writeUsageAudit.js";

const REAL_TIME_SUBSCRIBER = "00000000-0000-0000-0000-000000000101";
const DELAYED_SUBSCRIBER = "00000000-0000-0000-0000-000000000105";
const EOD_EMEA_SUBSCRIBER = "00000000-0000-0000-0000-000000000110";
const APAC_DELAYED_SUBSCRIBER = "00000000-0000-0000-0000-000000000107";
const NO_REDIST_SUBSCRIBER = "00000000-0000-0000-0000-000000000104";

async function countAuditRows(
  subscriberId: string,
  instrumentId: string,
  endpoint: string,
): Promise<number> {
  const supabase = getSupabaseClient();
  const { count, error } = await supabase
    .from("usage_audit_log")
    .select("id", { count: "exact", head: true })
    .eq("subscriber_id", subscriberId)
    .eq("instrument_id", instrumentId)
    .eq("endpoint", endpoint);
  if (error) throw error;
  return count ?? 0;
}

async function latestAuditLicensedUse(
  subscriberId: string,
  instrumentId: string,
  endpoint: string,
): Promise<boolean | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("usage_audit_log")
    .select("licensed_use")
    .eq("subscriber_id", subscriberId)
    .eq("instrument_id", instrumentId)
    .eq("endpoint", endpoint)
    .order("accessed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.licensed_use ?? null;
}

describe("getInstrumentPrice integration", () => {
  beforeAll(() => {
    getSupabaseClient();
  });

  afterEach(() => {
    resetPricingCacheForTests();
  });

  it("returns real_time pricing for entitled subscriber", async () => {
    const supabase = getSupabaseClient();
    const endpoint = pricingEndpointForTicker("AAPL.O");
    const before = await countAuditRows(
      REAL_TIME_SUBSCRIBER,
      "00000000-0000-0000-0000-000000000204",
      endpoint,
    );

    const result = await getInstrumentPrice(supabase, {
      subscriberId: REAL_TIME_SUBSCRIBER,
      ticker: "AAPL.O",
      latency: "real_time",
      redistributionRequested: false,
    });

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.body.price_type).toBe("real_time");
      expect(result.body.served_latency).toBe("real_time");
    }

    const after = await countAuditRows(
      REAL_TIME_SUBSCRIBER,
      "00000000-0000-0000-0000-000000000204",
      endpoint,
    );
    expect(after).toBeGreaterThan(before);
    const licensed = await latestAuditLicensedUse(
      REAL_TIME_SUBSCRIBER,
      "00000000-0000-0000-0000-000000000204",
      endpoint,
    );
    expect(licensed).toBe(true);
  });

  it("denies real_time latency for delayed subscriber with audit", async () => {
    const supabase = getSupabaseClient();
    const endpoint = pricingEndpointForTicker("AAPL.O");
    const before = await countAuditRows(
      DELAYED_SUBSCRIBER,
      "00000000-0000-0000-0000-000000000204",
      endpoint,
    );

    const result = await getInstrumentPrice(supabase, {
      subscriberId: DELAYED_SUBSCRIBER,
      ticker: "AAPL.O",
      latency: "real_time",
      redistributionRequested: false,
    });

    expect(result.status).toBe(403);
    if (result.status === 403) {
      expect(result.body.code).toBe("ENTITLEMENT_LATENCY_DENIED");
    }

    const after = await countAuditRows(
      DELAYED_SUBSCRIBER,
      "00000000-0000-0000-0000-000000000204",
      endpoint,
    );
    expect(after).toBeGreaterThan(before);
    const licensed = await latestAuditLicensedUse(
      DELAYED_SUBSCRIBER,
      "00000000-0000-0000-0000-000000000204",
      endpoint,
    );
    expect(licensed).toBe(false);
  });

  it("allows eod equity for end_of_day EMEA subscriber", async () => {
    const supabase = getSupabaseClient();
    const result = await getInstrumentPrice(supabase, {
      subscriberId: EOD_EMEA_SUBSCRIBER,
      ticker: "VOD.L",
      latency: "eod",
      redistributionRequested: false,
    });

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.body.price_type).toBe("eod");
    }
  });

  it("denies fx asset class for end_of_day subscriber", async () => {
    const supabase = getSupabaseClient();
    const result = await getInstrumentPrice(supabase, {
      subscriberId: EOD_EMEA_SUBSCRIBER,
      ticker: "AUDJPY",
      latency: "eod",
      redistributionRequested: false,
    });

    expect(result.status).toBe(403);
    if (result.status === 403) {
      expect(result.body.code).toBe("ENTITLEMENT_ASSET_CLASS_DENIED");
    }
  });

  it("denies APAC region for delayed subscriber", async () => {
    const supabase = getSupabaseClient();
    const result = await getInstrumentPrice(supabase, {
      subscriberId: APAC_DELAYED_SUBSCRIBER,
      ticker: "AAPL.O",
      latency: "delayed",
      redistributionRequested: false,
    });

    expect(result.status).toBe(403);
    if (result.status === 403) {
      expect(result.body.code).toBe("ENTITLEMENT_REGION_DENIED");
    }
  });

  it("denies redistribution when subscriber lacks rights", async () => {
    const supabase = getSupabaseClient();
    const result = await getInstrumentPrice(supabase, {
      subscriberId: NO_REDIST_SUBSCRIBER,
      ticker: "AAPL.O",
      latency: "real_time",
      redistributionRequested: true,
    });

    expect(result.status).toBe(403);
    if (result.status === 403) {
      expect(result.body.code).toBe("ENTITLEMENT_REDISTRIBUTION_DENIED");
    }
  });

  it("isolates cache between subscriber tiers", async () => {
    const supabase = getSupabaseClient();

    const entitled = await getInstrumentPrice(supabase, {
      subscriberId: REAL_TIME_SUBSCRIBER,
      ticker: "AAPL.O",
      latency: "real_time",
      redistributionRequested: false,
    });
    expect(entitled.status).toBe(200);

    const denied = await getInstrumentPrice(supabase, {
      subscriberId: DELAYED_SUBSCRIBER,
      ticker: "AAPL.O",
      latency: "real_time",
      redistributionRequested: false,
    });
    expect(denied.status).toBe(403);
  });
});
