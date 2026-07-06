import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const apiHandler = "src/api/v1/pricing/getInstrumentPrice.ts";
const serviceFile = "src/services/getInstrumentPrice.ts";
const directTableAccessPattern = /\.from\s*\(\s*["']/;

describe("handler SQL governance", () => {
  it("keeps API handlers free of direct Supabase table access", () => {
    const source = readFileSync(join(process.cwd(), apiHandler), "utf8");
    expect(source).not.toMatch(directTableAccessPattern);
    expect(source).toContain("getInstrumentPrice(");
  });

  it("routes service-layer reads through executeSqlTemplate", () => {
    const source = readFileSync(join(process.cwd(), serviceFile), "utf8");
    expect(source).toContain("executeSqlTemplate");
    expect(source).not.toMatch(directTableAccessPattern);
  });

  it("loads all required SQL templates from disk", () => {
    const templates = readdirSync(join(process.cwd(), "sql-templates"));
    expect(templates.sort()).toEqual(
      [
        "get-entitlement.sql",
        "get-instrument-price.sql",
        "get-subscriber.sql",
        "insert-usage-audit-log.sql",
      ].sort(),
    );
  });
});
