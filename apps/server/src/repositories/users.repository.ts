import type { ObjectId } from "mongodb";
import type { Role } from "@pixelmart/shared";
import { collection } from "../db/collections.js";
import type { SellerProfile, UserDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";

export const usersRepository = {
  findByAuthUserId(authUserId: string) {
    return collection("users").findOne({ authUserId });
  },

  findByEmail(email: string) {
    return collection("users").findOne({ email: email.trim().toLowerCase() });
  },

  /** Public creators: active sellers only (buyers/admins are never listed). */
  findActiveSellers() {
    return collection("users")
      .find({ role: "seller", status: "active" })
      .sort({ createdAt: -1 })
      .toArray();
  },

  findByIds(ids: ObjectId[]) {
    return collection("users")
      .find({ _id: { $in: ids } })
      .toArray();
  },

  findById(id: string) {
    return collection("users").findOne({ _id: toObjectId(id) });
  },

  async create(document: UserDocument): Promise<UserDocument> {
    await collection("users").insertOne(document);
    return document;
  },

  async setRole(id: string, role: Role): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id) },
      { $set: { role, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async countActiveAdmins(): Promise<number> {
    return collection("users").countDocuments({ role: "admin", status: "active" });
  },

  async changeRoleIfCurrent(id: string, currentRole: Role, role: Role): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id), role: currentRole },
      { $set: { role, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  /** Approval promotes the applicant atomically with their seller profile. */
  async approveSeller(id: string, profile: SellerProfile): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id), role: "buyer" },
      { $set: { role: "seller", sellerProfile: profile, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async setStatus(id: string, status: UserDocument["status"]): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id) },
      { $set: { status, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async setStatusIfCurrent(
    id: string,
    currentStatus: UserDocument["status"],
    status: UserDocument["status"],
  ): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id), status: currentStatus },
      { $set: { status, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async updateProfile(
    id: string,
    patch: { displayName?: string; avatarUrl?: string; phone?: string; bio?: string },
  ): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id) },
      { $set: { ...patch, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },
};
