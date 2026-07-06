import { insertUsageAuditLog, type AuditWriteInput } from '../repositories/audit.js';
import type { UsageAuditEntry } from '../types/domain.js';

export async function recordInstrumentPricingAccess(input: AuditWriteInput): Promise<UsageAuditEntry> {
  return insertUsageAuditLog(input);
}
