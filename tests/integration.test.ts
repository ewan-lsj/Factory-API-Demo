import { config as loadEnv } from "dotenv";
import { beforeAll, describe, expect, it } from "vitest";
import { getSupabaseClient } from "../src/lib/supabase.js";
import { AuditService } from "../src/modules/audit.js";
import { DataAccessRepository } from "../src/repositories/data-access.js";
import { PricingService } from "../src/services/pricing-service.js";

loadEnv();

const hasEnv = Boolean(
  process.env.SUPABASE_URL &&
    (process.env.SUPABASE_SECRET_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
);

describe.skipIf(!hasEnv)("integration: pricing against Supabase", () => {
  let service: PricingService;
  let repo: DataAccessRepository;

  const realTimeSubscriberId = "00000000-0000-0000-0000-000000000101";
  const delayedSubscriberId = "00000000-0000-0000-0000-000000000105";
  const instrumentId = "00000000-0000-0000-0000-000000000204";

  beforeAll(() => {
    const supabase = getSupabaseClient();
    repo = new DataAccessRepository(supabase);
    service = new PricingService(repo, new AuditService(supabase));
  });

  it("allows real_time subscriber and writes licensed audit row", async () => {
    const before = await repo.countAuditRows(realTimeSubscriberId, instrumentId);

    const outcome = await service.getInstrumentPrice({
      subscriberId: realTimeSubscriberId,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    expect(outcome.status).toBe(200);
    if (outcome.status === 200) {
      expect(outcome.body.data.price.latency).toBe("real_time");
    }

    const after = await repo.countAuditRows(realTimeSubscriberId, instrumentId);
    expect(after).toBeGreaterThan(before);
  });

  it("denies delayed subscriber real_time and writes denied audit row", async () => {
    const before = await repo.countAuditRows(delayedSubscriberId, instrumentId);

    const outcome = await service.getInstrumentPrice({
      subscriberId: delayedSubscriberId,
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });

    expect(outcome.status).toBe(403);
    if (outcome.status === 403) {
      expect(outcome.body.error.code).toBe("ENTITLEMENT_LATENCY_DENIED");
    }

    const after = await repo.countAuditRows(delayedSubscriberId, instrumentId);
    expect(after).toBeGreaterThan(before);
  });
});
