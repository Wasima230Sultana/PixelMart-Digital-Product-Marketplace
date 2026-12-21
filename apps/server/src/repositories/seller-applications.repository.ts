import { collection } from "../db/collections.js";
import type { SellerApplicationDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";
import { buildUpdate, type UpdatableField } from "../lib/updates.js";

export const sellerApplicationsRepository = {
  findByUserId(userId: string) {
    return collection("sellerApplications").findOne({
      userId: toObjectId(userId),
    });
  },

  findById(id: string) {
    return collection("sellerApplications").findOne({ _id: toObjectId(id) });
  },

  findAll(status?: SellerApplicationDocument["status"]) {
    const filter = status ? { status } : {};
    return collection("sellerApplications").find(filter).sort({ submittedAt: -1 }).toArray();
  },

  async create(document: SellerApplicationDocument): Promise<SellerApplicationDocument> {
    await collection("sellerApplications").insertOne(document);
    return document;
  },

  async updateById(
    id: string,
    patch: Partial<SellerApplicationDocument>,
    unset: readonly UpdatableField<SellerApplicationDocument>[] = [],
  ): Promise<boolean> {
    const { _id: _ignored, ...safePatch } = patch;
    void _ignored;
    const result = await collection("sellerApplications").updateOne(
      { _id: toObjectId(id) },
      buildUpdate(safePatch, unset),
    );
    return result.modifiedCount === 1;
  },
};
