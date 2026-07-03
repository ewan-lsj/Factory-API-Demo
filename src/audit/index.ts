import type { Pool } from "pg";
import { runTemplate, type TemplateRunner } from "../db/templates.js";

export interface AuditInput {
  subscriberId: string;
  endpoint: string;
  instrumentId: string | null;
  licensedUse: boolean;
}

export async function writeAudit(
  pool: Pool,
  input: AuditInput,
  runQuery: TemplateRunner = runTemplate
): Promise<void> {
  await runQuery(pool, "insert_usage_audit", [
    input.subscriberId,
    input.endpoint,
    input.instrumentId,
    input.licensedUse,
  ]);
}

export async function writeAuditOrFailClosed(
  pool: Pool,
  input: AuditInput,
  runQuery: TemplateRunner = runTemplate
): Promise<void> {
  try {
    await writeAudit(pool, input, runQuery);
  } catch (error) {
    throw new AuditWriteError(
      "Failed to record usage audit log entry; licensed data access denied.",
      error
    );
  }
}

export class AuditWriteError extends Error {
  constructor(
    message: string,
    public readonly cause: unknown
  ) {
    super(message);
    this.name = "AuditWriteError";
  }
}
