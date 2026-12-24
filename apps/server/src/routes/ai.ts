import { Router } from "express";
import { recommendationQuerySchema } from "@pixelmart/shared";
import { parseQuery } from "../controllers/shared.js";
import { asyncRoute } from "../lib/async-route.js";
import { getRecommendations } from "../services/recommendation.service.js";

/** Public catalog recommendations; Gemini is invoked only inside Express. */
export const aiRouter = Router();

aiRouter.get(
  "/recommendations",
  asyncRoute(async (req, res) => {
    const query = parseQuery(recommendationQuerySchema, req.query);
    res.json({ data: await getRecommendations(query) });
  }),
);
