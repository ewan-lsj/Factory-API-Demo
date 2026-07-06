import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const HANDLER_PATHS = [
  "src/routes/pricing.ts",
  "src/services/pricing-service.ts",
  "src/app.ts",
];

const SQL_PATTERNS = [
  /\bSELECT\b[\s\S]*\bFROM\b/i,
  /\bINSERT\s+INTO\b/i,
  /\bUPDATE\b[\s\S]*\bSET\b/i,
  /\bDELETE\s+FROM\b/i,
];

describe("governance: no raw SQL in handlers", () => {
  for (const relativePath of HANDLER_PATHS) {
    it(`${relativePath} contains no raw SQL`, () => {
      const content = readFileSync(join(process.cwd(), relativePath), "utf8");
      for (const pattern of SQL_PATTERNS) {
        expect(content).not.toMatch(pattern);
      }
    });
  }
});

describe("governance: required SQL templates exist", () => {
  const templatesDir = join(process.cwd(), "sql-templates");
  const files = readdirSync(templatesDir);

  it("includes get-instrument-price.sql", () => {
    expect(files).toContain("get-instrument-price.sql");
    const sql = readFileSync(join(templatesDir, "get-instrument-price.sql"), "utf8");
    expect(sql).toMatch(/GET \/api\/v1\/pricing\/instruments/);
    expect(sql).toMatch(/:ticker/);
    expect(sql).toMatch(/:latency/);
  });

  it("includes insert-usage-audit-log.sql", () => {
    expect(files).toContain("insert-usage-audit-log.sql");
    const sql = readFileSync(join(templatesDir, "insert-usage-audit-log.sql"), "utf8");
    expect(sql).toMatch(/usage_audit_log/);
    expect(sql).toMatch(/:subscriber_id/);
    expect(sql).toMatch(/:licensed_use/);
  });
});
