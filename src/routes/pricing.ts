import { Hono } from "hono";
import { parseLatencyScope, parseRedistributionIntent } from "../entitlements.js";
import { PricingService } from "../pricingService.js";
import type { PricingResult } from "../types.js";

export function createPricingRoutes(service: PricingService): Hono {
  const app = new Hono();

  app.get("/api/v1/pricing/instruments/:ticker/prices", async (context) => {
    const subscriberId = context.req.header("x-subscriber-id");
    if (!subscriberId) {
      return context.json(
        {
          error: "MISSING_SUBSCRIBER",
          message: "X-Subscriber-Id header is required.",
        },
        400,
      );
    }

    const ticker = context.req.param("ticker");
    const requestedLatency = parseLatencyScope(context.req.query("latency"));
    if (!requestedLatency) {
      return context.json(
        {
          error: "INVALID_LATENCY",
          message: "Query parameter latency must be one of: real_time, delayed, eod.",
        },
        400,
      );
    }

    const redistributionIntent = parseRedistributionIntent(
      context.req.query("redistribution"),
    );

    const result = await service.getInstrumentPrice({
      subscriberId,
      ticker,
      requestedLatency,
      redistributionIntent,
    });

    return context.json(formatPricingResponse(result), result.status);
  });

  return app;
}

function formatPricingResponse(result: PricingResult) {
  if ("status" in result && result.status === 403) {
    return {
      error: result.error,
      message: result.message,
    };
  }

  return {
    data: result.data,
    latencyDowngrade: result.latencyDowngrade ?? null,
  };
}
