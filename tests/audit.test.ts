import type { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { AuditWriteError, writeAuditOrFailClosed } from "../src/audit/index.js";

vi.mock("../src/db/templates.js", () => ({
  runTemplate: vi.fn(),
}));

import { runTemplate } from "../src/db/templates.js";

const mockPool = {} as Pool;

describe("writeAuditOrFailClosed", () => {
  it("throws AuditWriteError when audit write fails", async () => {
    vi.mocked(runTemplate).mockRejectedValueOnce(new Error("db down"));

    await expect(
      writeAuditOrFailClosed(mockPool, {
        subscriberId: "11111111-1111-1111-1111-111111111111",
        endpoint: "/api/v1/pricing/instruments/AAPL/prices",
        instrumentId: "22222222-2222-2222-2222-222222222222",
        licensedUse: true,
      })
    ).rejects.toBeInstanceOf(AuditWriteError);
  });
});
