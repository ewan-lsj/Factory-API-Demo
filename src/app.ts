import Fastify from 'fastify';
import { registerPricingRoutes } from './routes/pricing.js';
import { registerReferenceRoutes } from './routes/reference.js';

export async function buildApp() {
  const app = Fastify({ logger: false });
  await registerPricingRoutes(app);
  await registerReferenceRoutes(app);
  return app;
}
