import { serve } from "@hono/node-server";
import "dotenv/config";
import { createApp } from "./app.js";
import { closePool } from "./db.js";

const app = createApp();
const port = Number(process.env.PORT ?? 3000);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Market data API listening on http://localhost:${info.port}`);
});

process.on("SIGINT", async () => {
  await closePool();
  process.exit(0);
});

export default app;
