
import type { Express, Request, Response } from "express";

import { createApp } from "../src/app.js";
import { assertProductionConfig, loadEnv } from "../src/config/env.js";
import { createIndexes } from "../src/db/collections.js";
import { logger } from "../src/lib/logger.js";
import { connectMongo } from "../src/lib/mongo.js";

let appPromise: Promise<Express> | undefined;

async function initializeApp(): Promise<Express> {
  const env = loadEnv();

  if (env.NODE_ENV === "production") {
    assertProductionConfig(env);
  }

  // Connect before creating Better Auth or the Express app.
  await connectMongo();

  // Ensure application collections and indexes exist.
  await createIndexes();

  return createApp();
}

export default async function handler(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    appPromise ??= initializeApp();

    const app = await appPromise;
    app(req, res);
  } catch (error) {
    appPromise = undefined;

    logger.error({ err: error }, "Vercel API initialization failed");

    res.status(500).json({
      error: "Internal server error",
    });
  }
}
