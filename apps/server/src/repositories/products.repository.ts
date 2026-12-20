import type { ObjectId } from "mongodb";
import type { Filter } from "mongodb";
import { collection } from "../db/collections.js";
import type { ProductDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";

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

  findByIds(ids: ObjectId[]) {
    return collection("products")
      .find({ _id: { $in: ids } })
      .toArray();
  },

  async create(document: ProductDocument): Promise<ProductDocument> {
    await collection("products").insertOne(document);
    return document;
  },

  async updateById(id: string, patch: Partial<ProductDocument>): Promise<boolean> {
    const { _id: _ignored, ...safePatch } = patch;
    void _ignored;
    const result = await collection("products").updateOne(
      { _id: toObjectId(id) },
      { $set: { ...safePatch, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  /** Used by search in Phase 4; scoped to approved, active, unsuspended sellers. */
  findPublic(filter: Filter<ProductDocument>) {
    return collection("products").find(filter);
  },

  async countPublic(filter: Filter<ProductDocument>): Promise<number> {
    return collection("products").countDocuments(filter);
  },
};
