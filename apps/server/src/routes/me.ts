import { Router } from "express";
import { ERROR_CODES, updateMeSchema } from "@pixelmart/shared";
import { verifyBuyer, verifyToken } from "../auth/verify.js";
import { getDb } from "../lib/mongo.js";
import { AppError } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { usersRepository } from "../repositories/users.repository.js";

export const meRouter = Router();

// Every /api/me route is authenticated and re-reads the live user document.
meRouter.use(verifyToken);

meRouter.get("/", (req, res) => {
  const user = req.user;
  if (!user) throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");
  res.json({ data: user });
});

meRouter.patch("/", async (req, res) => {
  const user = req.user;
  if (!user) throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");

  // Strict schema: role/status/id sent by a client are rejected here.
  const parsed = updateMeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Request validation failed",
      parsed.error.issues,
    );
  }

  // Keep the Better Auth user record in sync so the session menu also updates
  // (works for both cookie and Bearer JWT requests).
  if (parsed.data.displayName) {
    await getDb()
      .collection("user")
      .updateOne({ _id: toObjectId(user.authUserId) }, { $set: { name: parsed.data.displayName } });
  }
  await usersRepository.updateProfile(user.userId, parsed.data);
  const updated = await usersRepository.findByAuthUserId(user.authUserId);
  res.json({
    data: {
      id: user.userId,
      email: updated?.email ?? user.email,
      displayName: updated?.displayName ?? user.displayName,
      role: updated?.role ?? user.role,
      status: updated?.status ?? user.status,
    },
  });
});

meRouter.get("/owned-products", verifyBuyer, async (req, res) => {
  const user = req.user;
  if (!user) throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");

  const orders = await ordersRepository.findByBuyer(user.userId);
  const productIds = new Set<string>();
  for (const order of orders) {
    if (order.status !== "paid") continue;
    for (const item of order.items) productIds.add(toIdString(item.productId));
  }
  res.json({ data: { productIds: [...productIds] } });
});
