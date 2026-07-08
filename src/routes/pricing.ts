import type { FastifyInstance } from 'fastify';
import { invalidLatency, missingSubscriberId } from '../errors/api-errors.js';
import { getInstrumentPrice, parseBooleanFlag, parseLatency } from '../services/pricing.js';

export async function registerPricingRoutes(app: FastifyInstance): Promise<void> {
  app.get<{
    Params: { ticker: string };
    Querystring: { latency?: string; redistribution?: string; allow_downgrade?: string };
    Headers: { 'x-subscriber-id'?: string };
  }>('/api/v1/pricing/instruments/:ticker/prices', async (request, reply) => {
    const subscriberId = request.headers['x-subscriber-id'];
    if (!subscriberId) {
      return reply.status(400).send(missingSubscriberId());
    }

    const latency = parseLatency(request.query.latency);
    if (!latency) {
      return reply.status(400).send(invalidLatency());
    }

    const result = await getInstrumentPrice({
      subscriberId,
      ticker: request.params.ticker,
      requestedLatency: latency,
      redistribution: parseBooleanFlag(request.query.redistribution),
      allowDowngrade: parseBooleanFlag(request.query.allow_downgrade),
    });

    switch (result.status) {
      case 'success':
        return reply.status(200).send(result.body);
      case 'forbidden':
        return reply.status(403).send(result.body);
      case 'not_found':
        return reply.status(404).send(result.body);
      case 'audit_failure':
        return reply.status(500).send(result.body);
      default:
        return reply.status(500).send({ error: 'INTERNAL_ERROR', message: 'Unexpected pricing handler state.' });
    }
  });
}
