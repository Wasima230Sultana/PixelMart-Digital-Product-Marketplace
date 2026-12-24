import type { RecommendationsResponse } from "@pixelmart/shared";
import { publicGet, queryString } from "./public-api";

/** Public recommendations API — Gemini stays strictly server-side. */
export const aiApi = {
  recommendations: (params: { q?: string; productId?: string; limit?: number }) =>
    publicGet<RecommendationsResponse>(`/api/ai/recommendations${queryString(params)}`),
};
