import "dotenv/config";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { getSupabaseClient } from "../lib/supabase.js";
import { getInstrumentPrice } from "../services/getInstrumentPrice.js";

const inputSchema = z.object({
  subscriber_id: z.string().uuid(),
  ticker: z.string().min(1),
  latency: z.enum(["real_time", "delayed", "eod"]),
  redistribution_requested: z.boolean().optional().default(false),
});

const server = new Server(
  {
    name: "business-data-api",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_instrument_price",
      description:
        "Get governed instrument-level pricing via the shared entitlement and audit pipeline.",
      inputSchema: {
        type: "object",
        properties: {
          subscriber_id: {
            type: "string",
            description: "Subscriber UUID (gateway-authenticated in production).",
          },
          ticker: { type: "string", description: "Instrument ticker symbol." },
          latency: {
            type: "string",
            enum: ["real_time", "delayed", "eod"],
            description: "Requested pricing latency.",
          },
          redistribution_requested: {
            type: "boolean",
            description: "Whether the caller intends to redistribute the data.",
          },
        },
        required: ["subscriber_id", "ticker", "latency"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== "get_instrument_price") {
    throw new Error(`Unknown tool: ${request.params.name}`);
  }

  const input = inputSchema.parse(request.params.arguments ?? {});
  const supabase = getSupabaseClient();
  const result = await getInstrumentPrice(supabase, {
    subscriberId: input.subscriber_id,
    ticker: input.ticker,
    latency: input.latency,
    redistributionRequested: input.redistribution_requested,
  });

  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({ status: result.status, body: result.body }, null, 2),
      },
    ],
    isError: result.status >= 400,
  };
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

export { server };
