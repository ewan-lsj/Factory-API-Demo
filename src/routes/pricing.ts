import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { PricingService } from "../services/pricing-service.js";

const latencySchema = z.enum(["real_time", "delayed", "eod"]);

const querySchema = z.object({
  latency: latencySchema,
  redistribution: z
    .string()
    .optional()
    .default("false")
    .transform((v) => v === "true"),
});

export async function registerPricingRoutes(
  app: FastifyInstance,
  pricingService: PricingService,
): Promise<void> {
  app.get<{
    Params: { ticker: string };
    Headers: { "x-subscriber-id"?: string };
    Querystring: { latency: string; redistribution?: string };
  }>("/api/v1/pricing/instruments/:ticker/prices", async (request, reply) => {
    const subscriberId = request.headers["x-subscriber-id"];
    if (!subscriberId) {
      return reply.status(400).send({
        error: {
          code: "MISSING_SUBSCRIBER_ID",
          message: "Header x-subscriber-id is required.",
        },
      });
    }

    const parsedQuery = querySchema.safeParse(request.query);
    if (!parsedQuery.success) {
      return reply.status(400).send({
        error: {
          code: "INVALID_QUERY",
          message: "Invalid query parameters.",
          details: parsedQuery.error.flatten(),
        },
      });
    }

    const ticker = request.params.ticker?.trim();
    if (!ticker) {
      return reply.status(400).send({
        error: {
          code: "INVALID_TICKER",
          message: "Ticker path parameter is required.",
        },
      });
    }

    const outcome = await pricingService.getInstrumentPrice({
      subscriberId,
      ticker,
      requestedLatency: parsedQuery.data.latency,
      redistribution: parsedQuery.data.redistribution,
    });

    return reply.status(outcome.status).send(outcome.body);
  });
}
