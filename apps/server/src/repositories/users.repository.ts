import type { Role } from "@pixelmart/shared";
import { collection } from "../db/collections.js";
import type { UserDocument } from "../db/documents.js";
import { toObjectId } from "../lib/ids.js";

export const usersRepository = {
  findByAuthUserId(authUserId: string) {
    return collection("users").findOne({ authUserId });
  },

  findByEmail(email: string) {
    return collection("users").findOne({ email: email.trim().toLowerCase() });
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

  async setStatus(id: string, status: UserDocument["status"]): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id) },
      { $set: { status, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async updateProfile(
    id: string,
    patch: { displayName?: string; avatarUrl?: string },
  ): Promise<boolean> {
    const result = await collection("users").updateOne(
      { _id: toObjectId(id) },
      { $set: { ...patch, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },
};
