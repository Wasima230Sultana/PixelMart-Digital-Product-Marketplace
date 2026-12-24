/** AI recommendation contracts. Gemini is called only by Express. */

import { z } from "zod";
import type { ProductSummary } from "./catalog.js";

export const recommendationQuerySchema = z
  .object({
    /** Optional buyer interest, e.g. "minimal icon packs". */
    q: z.string().trim().min(1).max(120).optional(),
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
