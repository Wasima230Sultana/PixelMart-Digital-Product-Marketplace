import type { Request } from "express";
import { ERROR_CODES } from "@pixelmart/shared";
import { AppError, forbidden, unauthorized } from "./errors.js";
import { ordersRepository } from "../repositories/orders.repository.js";

const violation = (): AppError =>
  new AppError(403, ERROR_CODES.OWNERSHIP_VIOLATION, "You do not own this resource");

/** Strict self-only ownership — the default for buyer/seller resources. */
export function assertOwnership(req: Request, ownerId: string): void {
  if (!req.user) throw unauthorized();
  if (req.user.userId !== ownerId) throw violation();
}

/** Self or admin — only for moderation endpoints. */
export function assertOwnershipOrAdmin(req: Request, ownerId: string): void {
  if (!req.user) throw unauthorized();
  if (req.user.userId === ownerId || req.user.role === "admin") return;
  throw violation();
}

/** Entitlement check: a paid order must contain the product. */
export async function assertBuyerOwnsProduct(req: Request, productId: string): Promise<void> {
  if (!req.user) throw unauthorized();
  if (req.user.role !== "buyer") throw forbidden("Only buyers can download products");
  const order = await ordersRepository.hasPaidOrder(req.user.userId, productId);
  if (!order) throw violation();
}
