import { executeSqlTemplate } from "./sql-templates.js";

export interface AuditEntry {
  subscriberId: string;
  endpoint: string;
  instrumentId: string | null;
  licensedUse: boolean;
}

export class AuditWriteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditWriteError";
  }
}

export async function writeUsageAuditLog(entry: AuditEntry): Promise<string> {
  const rows = await executeSqlTemplate<{ id: string }>(
    "insert_usage_audit_log",
    [entry.subscriberId, entry.endpoint, entry.instrumentId, entry.licensedUse],
  );

  if (!rows.length || !rows[0].id) {
    throw new AuditWriteError("Failed to write usage audit log entry");
  }

  return rows[0].id;
}

/**
 * Fail-closed helper: if audit write fails on a licensed response, throw
 * instead of returning pricing data.
 */
export async function auditOrFail(entry: AuditEntry): Promise<void> {
  await writeUsageAuditLog(entry);
}

/** Best-effort audit for denied accesses — logs error but does not throw. */
export async function auditDeniedAccess(entry: AuditEntry): Promise<void> {
  try {
    await writeUsageAuditLog(entry);
  } catch (err) {
    console.error("Failed to write denied-access audit log:", err);
  }
}
