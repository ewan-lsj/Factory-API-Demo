import { getSupabaseClient } from '../lib/supabase.js';
import type { UsageAuditEntry } from '../types/domain.js';

export interface AuditWriteInput {
  subscriberId: string;
  endpoint: string;
  instrumentId: string;
  licensedUse: boolean;
}

export async function insertUsageAuditLog(input: AuditWriteInput): Promise<UsageAuditEntry> {
  const { data, error } = await getSupabaseClient()
    .from('usage_audit_log')
    .insert({
      subscriber_id: input.subscriberId,
      endpoint: input.endpoint,
      instrument_id: input.instrumentId,
      licensed_use: input.licensedUse,
    })
    .select('id, subscriber_id, endpoint, instrument_id, accessed_at, licensed_use')
    .single();

  if (error) {
    throw new Error(`Failed to write usage audit log: ${error.message}`);
  }

  return data as UsageAuditEntry;
}

export async function countUsageAuditLog(): Promise<number> {
  const { count, error } = await getSupabaseClient()
    .from('usage_audit_log')
    .select('id', { count: 'exact', head: true });

  if (error) {
    throw new Error(`Failed to count usage audit log: ${error.message}`);
  }

  return count ?? 0;
}
