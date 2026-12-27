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
      .aggregate<ReviewDocument>([
        { $match: { productId: toObjectId(productId), status: "visible" } },
        ...verifiedOrderStages(),
        { $sort: { createdAt: -1 } },
        { $project: { verifiedOrder: 0 } },
      ])
      .toArray();
  },

  findRecentVisible(limit: number) {
    return collection("reviews")
      .aggregate<ReviewDocument>([
        { $match: { status: "visible" } },
        ...verifiedOrderStages(),
        { $sort: { createdAt: -1 } },
        { $limit: limit },
        { $project: { verifiedOrder: 0 } },
      ])
      .toArray();
  },

  findById(id: string) {
    return collection("reviews").findOne({ _id: toObjectId(id) });
  },

  async hasProductReference(productId: string): Promise<boolean> {
    return Boolean(
      await collection("reviews").findOne(
        { productId: toObjectId(productId) },
        { projection: { _id: 1 } },
      ),
    );
  },

  async create(document: ReviewDocument): Promise<ReviewDocument> {
    await collection("reviews").insertOne(document);
    return document;
  },

  updateOwnedById(id: string, buyerId: string, patch: Partial<ReviewDocument>) {
    const { _id: _ignored, ...safePatch } = patch;
    void _ignored;
    return collection("reviews").findOneAndUpdate(
      { _id: toObjectId(id), buyerId: toObjectId(buyerId) },
      { $set: { ...safePatch, updatedAt: new Date() } },
      { returnDocument: "before" },
    );
  },

  deleteOwnedById(id: string, buyerId: string) {
    return collection("reviews").findOneAndDelete({
      _id: toObjectId(id),
      buyerId: toObjectId(buyerId),
    });
  },

  moderateById(id: string, reason: string) {
    return collection("reviews").findOneAndUpdate(
      { _id: toObjectId(id), status: "visible" },
      {
        $set: {
          status: "hidden",
          moderationReason: reason,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "before" },
    );
  },
};

function verifiedOrderStages() {
  return [
    {
      $lookup: {
        from: "orders",
        let: { orderId: "$orderId", buyerId: "$buyerId", productId: "$productId" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$_id", "$$orderId"] },
                  { $eq: ["$buyerId", "$$buyerId"] },
                  { $eq: ["$status", "paid"] },
                  { $in: ["$$productId", "$items.productId"] },
                ],
              },
            },
          },
          { $project: { _id: 1 } },
        ],
        as: "verifiedOrder",
      },
    },
    { $match: { "verifiedOrder.0": { $exists: true } } },
  ];
}
