import type { ChatRequest, ChatResponse, RecommendationsResponse } from "@pixelmart/shared";
import { apiPost } from "./api";
import { publicGet, queryString } from "./public-api";

/** Public AI endpoints — Gemini stays strictly server-side. */
export const aiApi = {
  recommendations: (params: { q?: string; productId?: string; limit?: number }) =>
    publicGet<RecommendationsResponse>(`/api/ai/recommendations${queryString(params)}`),

  chat: (body: ChatRequest) => apiPost<ChatResponse>("/api/ai/chat", body),
};
