import { insertUsageAuditLog, type AuditWriteInput } from '../db/market-data-repository.js';
import type { UsageAuditEntry } from '../entitlements/types.js';

export async function recordInstrumentPricingAccess(input: AuditWriteInput): Promise<UsageAuditEntry> {
  return insertUsageAuditLog(input);
}
