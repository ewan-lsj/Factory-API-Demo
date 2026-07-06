import type { FastifyInstance } from 'fastify';
import {
  getInstrumentPrice,
  parsePriceType,
  parseRedistribution,
} from '../services/pricing.js';

export async function registerPricingRoutes(app: FastifyInstance): Promise<void> {
  app.get<{
    Params: { ticker: string };
    Querystring: { price_type?: string; redistribution?: string };
    Headers: { 'x-subscriber-id'?: string };
  }>('/api/v1/pricing/instruments/:ticker/prices', async (request, reply) => {
    const subscriberId = request.headers['x-subscriber-id'];
    if (!subscriberId) {
      return reply.status(400).send({
        error: 'MISSING_SUBSCRIBER_ID',
        message: 'Header x-subscriber-id is required.',
      });
    }

    const priceType = parsePriceType(request.query.price_type);
    if (!priceType) {
      return reply.status(400).send({
        error: 'INVALID_PRICE_TYPE',
        message: 'Query parameter price_type must be one of: real_time, delayed, eod.',
      });
    }

    const redistribution = parseRedistribution(request.query.redistribution);
    const result = await getInstrumentPrice({
      subscriberId,
      ticker: request.params.ticker,
      priceType,
      redistribution,
    });

    switch (result.status) {
      case 'success':
        return reply.status(200).send(result.body);
      case 'forbidden':
        return reply.status(403).send(result.body);
      case 'not_found':
        return reply.status(404).send(result.body);
      case 'bad_request':
        return reply.status(400).send(result.body);
      case 'audit_failure':
        return reply.status(500).send(result.body);
      case 'price_not_found':
        return reply.status(404).send(result.body);
      default:
        return reply.status(500).send({
          error: 'INTERNAL_ERROR',
          message: 'Unexpected pricing handler state.',
        });
    }
  });
}
