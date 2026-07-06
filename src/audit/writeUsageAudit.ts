import type { SupabaseClient } from "@supabase/supabase-js";
import { executeSqlTemplate } from "../sql/executeSqlTemplate.js";

export const PRICING_INSTRUMENT_ENDPOINT =
  "/api/v1/pricing/instruments/{ticker}/prices";

export function pricingEndpointForTicker(ticker: string): string {
  return `/api/v1/pricing/instruments/${ticker}/prices`;
}

export type AuditWriteResult =
  | { success: true; auditId: string }
  | { success: false; error: string };

export async function writeUsageAudit(
  supabase: SupabaseClient,
  input: {
    subscriberId: string;
    endpoint: string;
    instrumentId: string;
    licensedUse: boolean;
  },
): Promise<AuditWriteResult> {
  try {
    const row = (await executeSqlTemplate(supabase, "insert-usage-audit-log", {
      subscriberId: input.subscriberId,
      endpoint: input.endpoint,
      instrumentId: input.instrumentId,
      licensedUse: input.licensedUse,
    })) as { id: string };
    return { success: true, auditId: row.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown audit error";
    return { success: false, error: message };
  }
}
