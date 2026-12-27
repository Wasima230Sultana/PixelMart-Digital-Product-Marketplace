import express, { type Express } from "express";
import { createApp } from "./express-app.js";
import { assertProductionConfig, loadEnv } from "./config/env.js";
import { createIndexes } from "./db/collections.js";
import { logger } from "./lib/logger.js";
import { connectMongo } from "./lib/mongo.js";

let appPromise: Promise<Express> | undefined;

async function initializeApp(): Promise<Express> {
  const env = loadEnv();

  if (env.NODE_ENV === "production") {
    assertProductionConfig(env);
  }

  await connectMongo();
  await createIndexes();
  const initializedApp = createApp();

  logger.info(
    { env: env.NODE_ENV, origin: env.BETTER_AUTH_URL ?? `http://localhost:${env.PORT}` },
    env.NODE_ENV === "production"
      ? "PixelMart backend deployed successfully - API is ready"
      : "PixelMart backend initialized successfully - API is ready",
  );

  return initializedApp;
}

function getInitializedApp(): Promise<Express> {
  if (!appPromise) {
    appPromise = initializeApp().catch((error: unknown) => {
      appPromise = undefined;
      throw error;
    });
  }

  return appPromise;
}

const app = express();

app.use(async (req, res, next) => {
  try {
    const initializedApp = await getInitializedApp();
    initializedApp(req, res, next);
  } catch (error) {
    logger.error({ err: error }, "Vercel API initialization failed");

    if (res.headersSent) {
      next(error);
      return;
    }

    res.status(500).json({
      error: "Internal server error",
    });
  }
});

export default app;
