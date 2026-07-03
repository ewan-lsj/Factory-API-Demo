import { Hono } from "hono";
import { createDbExecutor } from "./db.js";
import { PricingService } from "./pricingService.js";
import { createPricingRoutes } from "./routes/pricing.js";

export function createApp(service?: PricingService): Hono {
  const app = new Hono();
  const pricingService = service ?? new PricingService({ executor: createDbExecutor() });

  app.get("/health", (context) => context.json({ status: "ok" }));

  app.route("/", createPricingRoutes(pricingService));

  return app;
}
