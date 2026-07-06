import type { Request, Response } from "express";
import { z } from "zod";
import { getSupabaseClient } from "../../../lib/supabase.js";
import {
  getInstrumentPrice,
  type GetInstrumentPriceResult,
} from "../../../services/getInstrumentPrice.js";

const latencySchema = z.enum(["real_time", "delayed", "eod"]);

const querySchema = z.object({
  latency: latencySchema,
  redistribution: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export async function getInstrumentPriceHandler(
  req: Request,
  res: Response,
): Promise<void> {
  const subscriberId = req.header("x-subscriber-id");
  if (!subscriberId) {
    res.status(401).json({
      error: "Unauthorized",
      code: "SUBSCRIBER_ID_REQUIRED",
      message:
        "Missing x-subscriber-id header. In production this is set by the API gateway after authentication.",
    });
    return;
  }

  const tickerParam = req.params.ticker;
  const ticker = Array.isArray(tickerParam) ? tickerParam[0] : tickerParam;
  if (!ticker) {
    res.status(400).json({
      error: "Bad Request",
      code: "TICKER_REQUIRED",
      message: "Ticker path parameter is required.",
    });
    return;
  }

  const parsedQuery = querySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    res.status(400).json({
      error: "Bad Request",
      code: "INVALID_QUERY",
      message: "Query parameter 'latency' must be one of real_time, delayed, or eod.",
    });
    return;
  }

  const redistributionHeader = req.header("x-redistribution-intent");
  const redistributionRequested =
    parsedQuery.data.redistribution ??
    redistributionHeader?.toLowerCase() === "true";

  const supabase = getSupabaseClient();
  const result: GetInstrumentPriceResult = await getInstrumentPrice(supabase, {
    subscriberId,
    ticker,
    latency: parsedQuery.data.latency,
    redistributionRequested,
  });

  res.status(result.status).json(result.body);
}
