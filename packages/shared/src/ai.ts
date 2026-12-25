/** AI recommendation contracts. Gemini is called only by Express. */

import { z } from "zod";
import type { ProductSummary } from "./catalog.js";

export const recommendationQuerySchema = z
  .object({
    /** Optional buyer interest, e.g. "minimal icon packs". */
    q: z.string().trim().min(1).max(200).optional(),
    /** Optional product being viewed; recommendations are similar and exclude it. */
    productId: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Invalid product id")
      .optional(),
    limit: z.coerce.number().int().min(1).max(8).default(4),
  })
  .strict();

export type RecommendationQuery = z.infer<typeof recommendationQuerySchema>;

export interface RecommendationItem {
  /** Always an approved product id verified against MongoDB. */
  productId: string;
  reason: string;
  product: ProductSummary;
}

export interface RecommendationsResponse {
  items: RecommendationItem[];
  /** `fallback` means Gemini was unavailable or returned no valid product ids. */
  source: "gemini" | "fallback";
}

/** Public conversational assistant — anyone can ask about PixelMart or anything else. */
export const chatMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(2000),
  })
  .strict();

export const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
    history: z.array(chatMessageSchema).max(10).optional(),
  })
  .strict();

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export interface ChatResponse {
  answer: string;
  /** `fallback` means Gemini was unavailable and a grounded catalog reply was used. */
  source: "gemini" | "fallback";
  /** Approved products mentioned or matched by the question (verified in MongoDB). */
  suggestions: RecommendationItem[];
}
