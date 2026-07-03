import Fastify from "fastify";
import type { Pool } from "pg";
import { ResponseCache } from "./cache/index.js";
import { loadConfig, type AppConfig } from "./config.js";
import { getPool } from "./db/pool.js";
import type { TemplateRunner } from "./db/templates.js";
import { registerPricingRoutes } from "./routes/pricing.js";
import { registerReferenceRoutes } from "./routes/reference.js";

export interface AppDependencies {
  config?: AppConfig;
  pool?: Pool;
  cache?: ResponseCache;
  runQuery?: TemplateRunner;
}

export async function buildApp(deps: AppDependencies = {}) {
  const config = deps.config ?? loadConfig();
  const pool = deps.pool ?? getPool(config);
  const cache = deps.cache ?? new ResponseCache(config);

  const app = Fastify({ logger: true });

  const routeDeps = { pool, config, cache, runQuery: deps.runQuery };
  await registerPricingRoutes(app, routeDeps);
  await registerReferenceRoutes(app, routeDeps);

  app.get("/health", async () => ({ status: "ok" }));

  return app;
}
