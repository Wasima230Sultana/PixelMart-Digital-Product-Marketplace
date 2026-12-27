import { Router } from "express";
import { getDb } from "../lib/mongo.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  const ping = await getDb().command({ ping: 1 });
  res.status(200).json({
    status: ping.ok === 1 ? "ok" : "degraded",
    mongo: ping.ok === 1,
    timestamp: new Date().toISOString(),
  });
});
