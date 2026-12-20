import { collection } from "../db/collections.js";
import type { ReviewDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";

export const reviewsRepository = {
  findByProductAndBuyer(productId: string, buyerId: string) {
    return collection("reviews").findOne({
      productId: toObjectId(productId),
      buyerId: toObjectId(buyerId),
    });
  },

  findVisibleByProduct(productId: string) {
    return collection("reviews")
      .find({ productId: toObjectId(productId), status: "visible" })
      .sort({ createdAt: -1 })
      .toArray();
  },

  findRecentVisible(limit: number) {
    return collection("reviews")
      .find({ status: "visible" })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
  },

  findById(id: string) {
    return collection("reviews").findOne({ _id: toObjectId(id) });
  },

  async create(document: ReviewDocument): Promise<ReviewDocument> {
    await collection("reviews").insertOne(document);
    return document;
  },

  async updateById(id: string, patch: Partial<ReviewDocument>): Promise<boolean> {
    const { _id: _ignored, ...safePatch } = patch;
    void _ignored;
    const result = await collection("reviews").updateOne(
      { _id: toObjectId(id) },
      { $set: { ...safePatch, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },
};
