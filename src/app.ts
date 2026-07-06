import Fastify from "fastify";
import { getSupabaseClient } from "./lib/supabase.js";
import { AuditService } from "./modules/audit.js";
import { DataAccessRepository } from "./repositories/data-access.js";
import { PricingService } from "./services/pricing-service.js";
import { registerPricingRoutes } from "./routes/pricing.js";

export async function buildApp() {
  const app = Fastify({ logger: true });

  const supabase = getSupabaseClient();
  const repo = new DataAccessRepository(supabase);
  const audit = new AuditService(supabase);
  const pricingService = new PricingService(repo, audit);

  app.get("/health", async () => ({ status: "ok", api_version: "v1" }));

  await registerPricingRoutes(app, pricingService);

  return app;
}
