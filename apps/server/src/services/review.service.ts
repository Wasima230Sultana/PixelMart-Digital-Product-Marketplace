import { ObjectId } from "mongodb";
import {
  reviewCreateSchema,
  reviewModerationSchema,
  reviewUpdateSchema,
  type OwnReviewSummary,
} from "@pixelmart/shared";
import { z } from "zod";
import type { ProductDocument, ReviewDocument } from "../db/documents.js";
import { conflict, forbidden, notFound, isMongoDuplicateKey } from "../lib/errors.js";
import { toIdString } from "../lib/ids.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { reviewsRepository } from "../repositories/reviews.repository.js";
import { requireRole } from "./access.js";

type ReviewInput = z.infer<typeof reviewCreateSchema>;
type ReviewUpdate = z.infer<typeof reviewUpdateSchema>;

function ownReviewSummary(
  review: ReviewDocument,
  product: ProductDocument,
  buyerName: string,
): OwnReviewSummary {
  return {
    id: toIdString(review._id ?? review.productId),
    productId: toIdString(review.productId),
    productTitle: product.title,
    productSlug: product.slug,
    buyerName,
    rating: review.rating,
    ...(review.title ? { title: review.title } : {}),
    body: review.body,
    createdAt: new Date(review.createdAt).toISOString(),
    status: review.status,
    ...(review.moderationReason ? { moderationReason: review.moderationReason } : {}),
  };
}

export async function createReview(buyerId: string, input: ReviewInput): Promise<OwnReviewSummary> {
  const buyer = await requireRole(buyerId, "buyer");
  const product = await productsRepository.findById(input.productId);
  if (!product?._id) throw notFound("Product not found");
  if (product.sellerId.equals(new ObjectId(buyerId))) {
    throw forbidden("Sellers cannot review their own products.");
  }

  const paidOrder = await ordersRepository.hasPaidOrder(buyerId, input.productId);
  if (!paidOrder?._id) {
    throw forbidden("A paid order is required before you can review this product.");
  }

  if (await reviewsRepository.findByProductAndBuyer(input.productId, buyerId)) {
    throw conflict("You have already reviewed this product.");
  }

  const now = new Date();
  const reviewId = new ObjectId();
  const review: ReviewDocument = {
    _id: reviewId,
    productId: product._id,
    buyerId: new ObjectId(buyerId),
    orderId: paidOrder._id,
    rating: input.rating,
    ...(input.title ? { title: input.title } : {}),
    body: input.body,
    status: "visible",
    createdAt: now,
    updatedAt: now,
  };

  try {
    await reviewsRepository.create(review);
  } catch (cause) {
    if (isMongoDuplicateKey(cause)) {
      throw conflict("You have already reviewed this product.");
    }
    throw cause;
  }

  if (!(await productsRepository.addVisibleReviewRating(input.productId, input.rating))) {
    throw notFound("Product not found");
  }

  return ownReviewSummary(review, product, buyer.displayName || "Verified buyer");
}

export async function updateReview(
  buyerId: string,
  reviewId: string,
  input: ReviewUpdate,
): Promise<OwnReviewSummary> {
  const buyer = await requireRole(buyerId, "buyer");
  const existing = await reviewsRepository.findById(reviewId);
  if (!existing || existing.buyerId.toHexString() !== buyerId) {
    throw notFound("Review not found");
  }

  const previous = await reviewsRepository.updateOwnedById(reviewId, buyerId, input);
  if (!previous) throw notFound("Review not found");

  const nextRating = input.rating ?? previous.rating;
  if (
    previous.status === "visible" &&
    previous.rating !== nextRating &&
    !(await productsRepository.updateVisibleReviewRating(
      toIdString(previous.productId),
      previous.rating,
      nextRating,
    ))
  ) {
    throw notFound("Product not found");
  }

  const updated = await reviewsRepository.findById(reviewId);
  if (!updated) throw notFound("Review not found");
  const product = await productsRepository.findById(toIdString(updated.productId));
  if (!product) throw notFound("Product not found");
  return ownReviewSummary(updated, product, buyer.displayName || "Verified buyer");
}

export async function deleteReview(buyerId: string, reviewId: string): Promise<{ id: string }> {
  await requireRole(buyerId, "buyer");
  const existing = await reviewsRepository.findById(reviewId);
  if (!existing || existing.buyerId.toHexString() !== buyerId) {
    throw notFound("Review not found");
  }

  const deleted = await reviewsRepository.deleteOwnedById(reviewId, buyerId);
  if (!deleted?._id) throw notFound("Review not found");

  if (deleted.status === "visible") {
    const updated = await productsRepository.removeVisibleReviewRating(
      toIdString(deleted.productId),
      deleted.rating,
    );
    if (!updated) throw notFound("Product not found");
  }

  return { id: toIdString(deleted._id) };
}

export async function removeReviewByAdmin(
  adminId: string,
  reviewId: string,
  reason: z.infer<typeof reviewModerationSchema>["reason"],
): Promise<{ id: string }> {
  await requireRole(adminId, "admin");
  const existing = await reviewsRepository.findById(reviewId);
  if (!existing) throw notFound("Review not found");
  if (existing.status !== "visible") throw conflict("Review has already been removed");

  const removed = await reviewsRepository.moderateById(reviewId, reason);
  if (!removed?._id) {
    const current = await reviewsRepository.findById(reviewId);
    if (!current) throw notFound("Review not found");
    throw conflict("Review has already been removed");
  }

  if (
    !(await productsRepository.removeVisibleReviewRating(
      toIdString(removed.productId),
      removed.rating,
    ))
  ) {
    throw notFound("Product not found");
  }

  return { id: toIdString(removed._id) };
}
