import type { ReviewSummary } from "@pixelmart/shared";
import { apiPost } from "./api";

export interface CreateReviewInput {
  productId: string;
  rating: number;
  title?: string;
  body: string;
}

export const reviewApi = {
  create: (input: CreateReviewInput) => apiPost<ReviewSummary>("/api/reviews", input),
};
