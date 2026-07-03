import Fastify from "fastify";
import { pricingRoutes } from "./routes/pricing.js";

export async function buildApp() {
  const app = Fastify({ logger: true });

  app.get("/health", async () => ({ status: "ok" }));

  await app.register(pricingRoutes);

  return app;
}
