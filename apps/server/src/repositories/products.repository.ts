import type { ObjectId } from "mongodb";
import type { Filter } from "mongodb";
import type { AdminProductFilter } from "@pixelmart/shared";
import { collection } from "../db/collections.js";
import type { ProductDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";
import { buildUpdate, type UpdatableField } from "../lib/updates.js";

export const productsRepository = {
  findById(id: string) {
    return collection("products").findOne({ _id: toObjectId(id) });
  },

  findBySlug(slug: string) {
    return collection("products").findOne({ slug });
  },

  findBySeller(sellerId: string) {
    return collection("products")
      .find({ sellerId: toObjectId(sellerId) })
      .sort({ createdAt: -1 })
      .toArray();
  },

  /** Admin moderation queue — optionally narrowed to one status. */
  findAll(status?: AdminProductFilter) {
    const filter =
      status === "archived" ? { isActive: false } : status ? { status, isActive: true } : {};
    return collection("products").find(filter).sort({ createdAt: -1 }).toArray();
  },

  findByIds(ids: ObjectId[]) {
    return collection("products")
      .find({ _id: { $in: ids } })
      .toArray();
  },

  async create(document: ProductDocument): Promise<ProductDocument> {
    await collection("products").insertOne(document);
    return document;
  },

  async updateById(
    id: string,
    patch: Partial<ProductDocument>,
    unset: readonly UpdatableField<ProductDocument>[] = [],
  ): Promise<boolean> {
    const { _id: _ignored, ...safePatch } = patch;
    void _ignored;
    const result = await collection("products").updateOne(
      { _id: toObjectId(id) },
      buildUpdate(safePatch, unset),
    );
    return result.modifiedCount === 1;
  },

  async deleteById(id: string): Promise<boolean> {
    const result = await collection("products").deleteOne({ _id: toObjectId(id) });
    return result.deletedCount === 1;
  },

  /** Used by search in Phase 4; scoped to approved, active, unsuspended sellers. */
  findPublic(filter: Filter<ProductDocument>) {
    return collection("products").find(filter);
  },

  async countPublic(filter: Filter<ProductDocument>): Promise<number> {
    return collection("products").countDocuments(filter);
  },

  /** Called once per item on the winning payment fulfillment transition. */
  async incrementSalesCount(id: string, by = 1): Promise<void> {
    await collection("products").updateOne({ _id: toObjectId(id) }, { $inc: { salesCount: by } });
  },

  async addVisibleReviewRating(id: string, rating: number): Promise<boolean> {
    const result = await collection("products").updateOne({ _id: toObjectId(id) }, [
      {
        $set: {
          averageRating: {
            $divide: [
              {
                $add: [
                  {
                    $multiply: [
                      { $ifNull: ["$averageRating", 0] },
                      { $ifNull: ["$reviewCount", 0] },
                    ],
                  },
                  rating,
                ],
              },
              { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] },
            ],
          },
          reviewCount: { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] },
          updatedAt: new Date(),
        },
      },
    ]);
    return result.matchedCount === 1;
  },

  async updateVisibleReviewRating(
    id: string,
    previousRating: number,
    nextRating: number,
  ): Promise<boolean> {
    const result = await collection("products").updateOne({ _id: toObjectId(id) }, [
      {
        $set: {
          averageRating: {
            $let: {
              vars: {
                count: { $ifNull: ["$reviewCount", 0] },
                total: {
                  $subtract: [
                    {
                      $multiply: [
                        { $ifNull: ["$averageRating", 0] },
                        { $ifNull: ["$reviewCount", 0] },
                      ],
                    },
                    previousRating - nextRating,
                  ],
                },
              },
              in: {
                $cond: [{ $gt: ["$$count", 0] }, { $divide: ["$$total", "$$count"] }, 0],
              },
            },
          },
          updatedAt: new Date(),
        },
      },
    ]);
    return result.matchedCount === 1;
  },

  async removeVisibleReviewRating(id: string, rating: number): Promise<boolean> {
    const result = await collection("products").updateOne({ _id: toObjectId(id) }, [
      {
        $set: {
          reviewCount: {
            $max: [{ $subtract: [{ $ifNull: ["$reviewCount", 0] }, 1] }, 0],
          },
          averageRating: {
            $let: {
              vars: {
                count: { $max: [{ $subtract: [{ $ifNull: ["$reviewCount", 0] }, 1] }, 0] },
                total: {
                  $subtract: [
                    {
                      $multiply: [
                        { $ifNull: ["$averageRating", 0] },
                        { $ifNull: ["$reviewCount", 0] },
                      ],
                    },
                    rating,
                  ],
                },
              },
              in: {
                $cond: [{ $gt: ["$$count", 0] }, { $divide: ["$$total", "$$count"] }, 0],
              },
            },
          },
          updatedAt: new Date(),
        },
      },
    ]);
    return result.matchedCount === 1;
  },
};
