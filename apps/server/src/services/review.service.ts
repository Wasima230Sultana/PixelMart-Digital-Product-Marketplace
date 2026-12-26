import { ObjectId } from "mongodb";
import { reviewCreateSchema, type ReviewSummary } from "@pixelmart/shared";
import { z } from "zod";
import type { ReviewDocument } from "../db/documents.js";
import { conflict, forbidden, notFound, isMongoDuplicateKey } from "../lib/errors.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { reviewsRepository } from "../repositories/reviews.repository.js";
import { requireRole } from "./access.js";

type ReviewInput = z.infer<typeof reviewCreateSchema>;

export async function createReview(
  buyerId: string,
  input: ReviewInput,
): Promise<ReviewSummary> {
  const buyer = await requireRole(buyerId, "buyer");
  const product = await productsRepository.findById(input.productId);
  if (!product?._id) throw notFound("Product not found");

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

  return {
    id: reviewId.toHexString(),
    productId: input.productId,
    productTitle: product.title,
    productSlug: product.slug,
    buyerName: buyer.displayName || "Verified buyer",
    rating: input.rating,
    ...(input.title ? { title: input.title } : {}),
    body: input.body,
    createdAt: now.toISOString(),
  };
}
