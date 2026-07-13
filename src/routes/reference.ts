import type { FastifyInstance } from 'fastify';
import { missingSubscriberId } from '../errors/api-errors.js';
import { resolveSubscriberId } from '../lib/resolve-subscriber-id.js';
import { parseBooleanFlag } from '../services/pricing.js';
import { getInstrumentReference } from '../services/reference.js';

export async function registerReferenceRoutes(app: FastifyInstance): Promise<void> {
  app.get<{
    Params: { ticker: string };
    Querystring: { subscriber_id?: string; redistribution?: string };
    Headers: { 'x-subscriber-id'?: string };
  }>('/api/v1/reference/instruments/:ticker', async (request, reply) => {
    const subscriberId = resolveSubscriberId(
      request.headers['x-subscriber-id'],
      request.query.subscriber_id,
    );
    if (!subscriberId) {
      return reply.status(400).send(missingSubscriberId());
    }

    const result = await getInstrumentReference({
      subscriberId,
      ticker: request.params.ticker,
      redistribution: parseBooleanFlag(request.query.redistribution),
    });

    switch (result.status) {
      case 'success':
        return reply.status(200).send(result.body);
      case 'forbidden':
        return reply.status(403).send(result.body);
      case 'not_found':
        return reply.status(404).send(result.body);
      default:
        return reply.status(500).send({ error: 'INTERNAL_ERROR', message: 'Unexpected reference handler state.' });
    }
  });
}
