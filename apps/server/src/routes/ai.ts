import { Router, type Request } from "express";
import { chatRequestSchema, recommendationQuerySchema } from "@pixelmart/shared";
import { parseBody, parseQuery } from "../controllers/shared.js";
import { asyncRoute } from "../lib/async-route.js";
import { answerQuestion } from "../services/assistant.service.js";
import { getRecommendations } from "../services/recommendation.service.js";

/** Public AI endpoints; Gemini is invoked only inside Express. */
export const aiRouter = Router();

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (first?.split(",")[0]?.trim() || req.ip || "anonymous").slice(0, 80);
}

aiRouter.get(
  "/recommendations",
  asyncRoute(async (req, res) => {
    const query = parseQuery(recommendationQuerySchema, req.query);
    res.json({ data: await getRecommendations(query) });
  }),
);

/** Any visitor can ask about PixelMart or anything else; no sign-in required. */
aiRouter.post(
  "/chat",
  asyncRoute(async (req, res) => {
    const body = parseBody(chatRequestSchema, req.body);
    res.json({ data: await answerQuestion(body, clientKey(req)) });
  }),
);
