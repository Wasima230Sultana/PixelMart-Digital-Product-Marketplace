import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { loadEnv } from "./config/env.js";
import { getAuth } from "./auth/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { requestId } from "./middleware/request-id.js";
import { healthRouter } from "./routes/health.js";
import { meRouter } from "./routes/me.js";
import { publicRouter } from "./routes/public.js";

export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(requestId);

  // Better Auth must be mounted before express.json() so it can read raw body.
  app.use("/api/auth", toNodeHandler(getAuth()));

  app.use(express.json({ limit: "1mb" }));
  app.use("/health", healthRouter);
  app.use("/api/me", meRouter);
  app.use("/api", publicRouter);

  // Later API routers are mounted here as they are implemented.
  app.use("/api", notFoundHandler);

  app.use(errorHandler);
  return app;
}
