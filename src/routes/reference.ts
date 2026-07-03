import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { ResponseCache } from "../cache/index.js";
import type { AppConfig } from "../config.js";
import { runTemplate, type TemplateRunner } from "../db/templates.js";
import type { EntitlementErrorBody, Entitlements, Instrument, Subscriber } from "../types.js";

export interface ReferenceRouteDeps {
  pool: Pool;
  config: AppConfig;
  cache: ResponseCache;
  runQuery?: TemplateRunner;
}

function parseBoolean(value: string | undefined): boolean {
  return value === "true" || value === "1";
}

export async function registerReferenceRoutes(
  app: FastifyInstance,
  deps: ReferenceRouteDeps
): Promise<void> {
  app.get<{
    Querystring: { redistribution?: string };
    Headers: { "x-subscriber-id"?: string };
  }>("/api/v1/reference/instruments", async (request, reply) => {
    const subscriberId = request.headers["x-subscriber-id"];
    if (!subscriberId) {
      return reply.status(401).send({
        error: "SUBSCRIBER_ID_REQUIRED",
        message: "X-Subscriber-Id header is required.",
      });
    }

    const redistributionRequested = parseBoolean(request.query.redistribution);

    const query = deps.runQuery ?? runTemplate;
    const subscribers = await query<Subscriber>(deps.pool, "get_subscriber", [subscriberId]);
    const subscriber = subscribers[0];
    if (!subscriber) {
      return reply.status(404).send({
        error: "SUBSCRIBER_NOT_FOUND",
        message: "Subscriber not found.",
      });
    }

    const entitlementRows = await query<Entitlements>(
      deps.pool,
      "get_entitlements_by_tier",
      [subscriber.tier]
    );
    const entitlements = entitlementRows[0];
    if (!entitlements) {
      return reply.status(500).send({
        error: "ENTITLEMENTS_NOT_CONFIGURED",
        message: `No entitlements configured for tier '${subscriber.tier}'.`,
      });
    }

    if (redistributionRequested) {
      const redistributionAllowed =
        subscriber.redistribution_allowed && entitlements.redistribution_scope;
      if (!redistributionAllowed) {
        const body: EntitlementErrorBody = {
          error: "ENTITLEMENT_REDISTRIBUTION_DENIED",
          message: "Subscriber is not entitled to redistribute this data.",
        };
        return reply.status(403).send(body);
      }
    }

    if (!entitlements.region_scope.includes(subscriber.region)) {
      const body: EntitlementErrorBody = {
        error: "ENTITLEMENT_REGION_DENIED",
        message: `Subscriber region '${subscriber.region}' is outside the entitled region scope.`,
      };
      return reply.status(403).send(body);
    }

    const instruments = await query<Instrument>(deps.pool, "list_instruments", [
      entitlements.asset_class_scope,
    ]);

    return reply.send({
      instruments: instruments.map((instrument) => ({
        ticker: instrument.ticker,
        name: instrument.name,
        asset_class: instrument.asset_class,
        exchange: instrument.exchange,
        country: instrument.country,
      })),
    });
  });
}
