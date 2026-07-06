import "dotenv/config";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/server.js";

const REAL_TIME_SUBSCRIBER = "00000000-0000-0000-0000-000000000101";
const DELAYED_SUBSCRIBER = "00000000-0000-0000-0000-000000000105";

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address === "object") {
        baseUrl = `http://127.0.0.1:${address.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe("HTTP /api/v1/pricing/instruments/{ticker}/prices", () => {
  it("returns 401 without x-subscriber-id", async () => {
    const response = await fetch(
      `${baseUrl}/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time`,
    );
    expect(response.status).toBe(401);
  });

  it("returns 200 for entitled request", async () => {
    const response = await fetch(
      `${baseUrl}/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time`,
      { headers: { "x-subscriber-id": REAL_TIME_SUBSCRIBER } },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ticker).toBe("AAPL.O");
    expect(body.served_latency).toBe("real_time");
  });

  it("returns 403 ENTITLEMENT_LATENCY_DENIED for delayed subscriber requesting real_time", async () => {
    const response = await fetch(
      `${baseUrl}/api/v1/pricing/instruments/AAPL.O/prices?latency=real_time`,
      { headers: { "x-subscriber-id": DELAYED_SUBSCRIBER } },
    );
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.code).toBe("ENTITLEMENT_LATENCY_DENIED");
  });
});
