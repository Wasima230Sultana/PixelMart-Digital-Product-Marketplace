import express, { type Express } from "express";
import cors from "cors";
import { createRequire } from "node:module";
import { toNodeHandler } from "better-auth/node";
import { corsOrigins, loadEnv } from "./config/env.js";
import { getAuth } from "./auth/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { requestId } from "./middleware/request-id.js";
import { adminRouter } from "./routes/admin.js";
import { aiRouter } from "./routes/ai.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { healthRouter } from "./routes/health.js";
import { localStorageRouter } from "./routes/local-storage.js";
import { meRouter } from "./routes/me.js";
import { ordersRouter } from "./routes/orders.js";
import { publicRouter } from "./routes/public.js";
import { reviewsRouter } from "./routes/reviews.js";
import { sellerApplicationsRouter } from "./routes/seller-applications.js";
import { sellerRouter } from "./routes/seller.js";

const require = createRequire(import.meta.url);
const helmet = require("helmet") as () => import("express").RequestHandler;


export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins(env),
      credentials: true,
    }),
  );
  app.use(requestId);

  app.get("/", (_req, res) => {
    res.status(200).type("text/plain").send("Backend connected");
  });

  // Better Auth and local uploads need the raw body, so mount before json().
  app.use("/api/auth", toNodeHandler(getAuth()));
  app.use("/api/storage", localStorageRouter);

  app.use(express.json({ limit: "1mb" }));
  app.use("/health", healthRouter);
  app.use("/api/me", meRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/seller-applications", sellerApplicationsRouter);
  app.use("/api/seller", sellerRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/reviews", reviewsRouter);
  app.use("/api", publicRouter);

  app.use("/api", notFoundHandler);

  app.use(errorHandler);
  return app;
}

export default createApp;
