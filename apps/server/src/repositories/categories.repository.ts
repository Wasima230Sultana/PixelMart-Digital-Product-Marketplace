import { collection } from "../db/collections.js";
import type { CategoryDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";

export const categoriesRepository = {
  findAllActive() {
    return collection("categories")
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray();
  },

  findBySlug(slug: string) {
    return collection("categories").findOne({ slug, isActive: true });
  },

  findById(id: string) {
    return collection("categories").findOne({ _id: toObjectId(id) });
  },

  async create(document: CategoryDocument): Promise<CategoryDocument> {
    await collection("categories").insertOne(document);
    return document;
  },

  async updateById(
    id: string,
    patch: Partial<CategoryDocument>,
  ): Promise<boolean> {
    const { _id: _ignored, ...safePatch } = patch;
    void _ignored;
    const result = await collection("categories").updateOne(
      { _id: toObjectId(id) },
      { $set: { ...safePatch, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async deactivate(id: string): Promise<boolean> {
    const result = await collection("categories").updateOne(
      { _id: toObjectId(id) },
      { $set: { isActive: false, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },
};
