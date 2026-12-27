import type { OwnReviewSummary } from "@pixelmart/shared";
import { apiDelete, apiPatch, apiPost } from "./api";

export interface CreateReviewInput {
  productId: string;
  rating: number;
  title?: string;
  body: string;
}

export interface UpdateReviewInput {
  rating: number;
  title?: string;
  body: string;
}

export const reviewApi = {
  create: (input: CreateReviewInput) => apiPost<OwnReviewSummary>("/api/reviews", input),
  update: (id: string, input: UpdateReviewInput) =>
    apiPatch<OwnReviewSummary>(`/api/reviews/${encodeURIComponent(id)}`, input),
  delete: (id: string) => apiDelete<{ id: string }>(`/api/reviews/${encodeURIComponent(id)}`),
};
