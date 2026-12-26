
import express from "express";
import { createApp } from "./express-app.js";
import { getAuth } from "./auth/auth.js";
import { assertProductionConfig, loadEnv } from "./config/env.js";
import { createIndexes } from "./db/collections.js";
import { logger } from "./lib/logger.js";
import { closeMongo, connectMongo } from "./lib/mongo.js";

async function main(): Promise<void> {
  const env = loadEnv();

  if (env.NODE_ENV === "production") {
    assertProductionConfig(env);
  }

  await connectMongo();
  await createIndexes();
  getAuth();

  // Vercel detects Express directly from this entry point.
  const app = express();

  // Mount the configured application after database initialization.
  app.use(createApp());

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "PixelMart API listening");
  });

  const shutdown = (signal: string): void => {
    logger.info({ signal }, "shutting down");

    server.close(() => {
      void closeMongo().finally(() => process.exit(0));
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  logger.fatal({ err: error }, "failed to start PixelMart API");
  process.exit(1);
});
