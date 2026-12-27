import { Router } from "express";
import { getDb } from "../lib/mongo.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const ping = await getDb().command({ ping: 1 });
  const ok = ping.ok === 1;
  res.status(200).json({
    status: ok ? "ok" : "degraded",
    mongo: ok,
    message: ok ? "PixelMart backend deployed successfully - API is ready" : "Database unavailable",
    timestamp: new Date().toISOString(),
  });
});
