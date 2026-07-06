import type { SupabaseClient } from "@supabase/supabase-js";

export interface AuditWriteInput {
  subscriberId: string;
  endpoint: string;
  instrumentId: string | null;
  licensedUse: boolean;
}

export class AuditService {
  constructor(private readonly supabase: SupabaseClient) {}

  async writeAudit(input: AuditWriteInput): Promise<void> {
    const { error } = await this.supabase.from("usage_audit_log").insert({
      subscriber_id: input.subscriberId,
      endpoint: input.endpoint,
      instrument_id: input.instrumentId,
      accessed_at: new Date().toISOString(),
      licensed_use: input.licensedUse,
    });

    if (error) {
      throw new Error(`Audit write failed: ${error.message}`);
    }
  }
}

export function buildPricingEndpoint(ticker: string): string {
  return `/api/v1/pricing/instruments/${ticker}/prices`;
}
