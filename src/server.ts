import "dotenv/config";
import { pathToFileURL } from "node:url";
import express from "express";
import { loadEnv } from "./lib/env.js";
import { getInstrumentPriceHandler } from "./api/v1/pricing/getInstrumentPrice.js";

const env = loadEnv();
const app = express();

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get(
  "/api/v1/pricing/instruments/:ticker/prices",
  (req, res, next) => {
    getInstrumentPriceHandler(req, res).catch(next);
  },
);

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({
      error: "Internal Server Error",
      code: "UNEXPECTED_ERROR",
      message: "An unexpected error occurred.",
    });
  },
);

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;

if (isMain) {
  app.listen(env.PORT, () => {
    console.log(`Business data API listening on port ${env.PORT}`);
  });
}

export { app };
