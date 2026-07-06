import Fastify from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerPricingRoutes } from "../src/routes/pricing.js";
import type { PricingService } from "../src/services/pricing-service.js";

describe("pricing route", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 when x-subscriber-id is missing", async () => {
    const app = Fastify();
    const mockService = { getInstrumentPrice: vi.fn() } as unknown as PricingService;
    await registerPricingRoutes(app, mockService);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: { code: "MISSING_SUBSCRIBER_ID" },
    });
    await app.close();
  });

  it("returns pricing payload from service", async () => {
    const app = Fastify();
    const mockService = {
      getInstrumentPrice: vi.fn().mockResolvedValue({
        status: 200,
        body: {
          data: {
            instrument: { ticker: "AAPL.O" },
            price: { value: 100, currency: "USD", latency: "real_time" },
          },
          entitlement: { licensed_use: true },
          meta: { api_version: "v1", cache_hit: false },
        },
      }),
    } as unknown as PricingService;

    await registerPricingRoutes(app, mockService);

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time",
      headers: { "x-subscriber-id": "00000000-0000-0000-0000-000000000101" },
    });

    expect(response.statusCode).toBe(200);
    expect(mockService.getInstrumentPrice).toHaveBeenCalledWith({
      subscriberId: "00000000-0000-0000-0000-000000000101",
      ticker: "AAPL.O",
      requestedLatency: "real_time",
      redistribution: false,
    });
    await app.close();
  });
});
