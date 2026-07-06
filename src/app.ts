import Fastify from 'fastify';
import { registerPricingRoutes } from './routes/pricing.js';

export async function buildApp() {
  const app = Fastify({ logger: false });
  await registerPricingRoutes(app);
  return app;
}
