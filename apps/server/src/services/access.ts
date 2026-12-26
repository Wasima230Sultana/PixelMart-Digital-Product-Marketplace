import type { Role } from "@pixelmart/shared";
import { forbidden } from "../lib/errors.js";
import { usersRepository } from "../repositories/users.repository.js";
import type { UserDocument } from "../db/documents.js";

/**
 * Middleware authenticates the request, but a role can change between that
 * check and the write. Services re-read the live document before mutating.
 */
export async function requireRole(userId: string, role: Role): Promise<UserDocument> {
  const user = await usersRepository.findById(userId);
  if (!user || user.status !== "active" || user.role !== role) throw forbidden();
  return user;
}

/** Used when an action is bound to an order rather than the current role. */
export async function requireActiveUser(userId: string): Promise<void> {
  const user = await usersRepository.findById(userId);
  if (!user || user.status !== "active") throw forbidden();
}
