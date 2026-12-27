import express, { type NextFunction, type Request, type Response } from "express";
import { ERROR_CODES, MAX_ASSET_SIZE_BYTES } from "@pixelmart/shared";
import { loadEnv, requireEnv } from "../config/env.js";
import { asyncRoute } from "../lib/async-route.js";
import { isOwnedAssetKey } from "../lib/assets.js";
import { AppError, forbidden, notFound, unauthorized } from "../lib/errors.js";
import { fileNameFromKey, readLocalFile, writeLocalFile } from "../lib/local-store.js";
import { verifyStorageToken } from "../lib/storage-token.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { usersRepository } from "../repositories/users.repository.js";

/**
 * Private local-disk storage (default in all environments; no R2 required).
 * Every URL carries a short-lived signed token; there is no static/public route
 * to these files, and every download rechecks paid-order entitlement.
 */
export const localStorageRouter = express.Router();

localStorageRouter.use((_req: Request, _res: Response, next: NextFunction): void => {
  const env = loadEnv();

  if (env.NODE_ENV === "production" || env.STORAGE_PROVIDER === "r2") {
    next(notFound("Storage endpoint not found"));
    return;
  }

  next();
});

function tokenOf(req: Request): string {
  return typeof req.query.token === "string" ? req.query.token : "";
}

function payloadOf(req: Request) {
  const payload = verifyStorageToken(tokenOf(req), requireEnv("BETTER_AUTH_SECRET", loadEnv()));
  if (!payload) throw unauthorized("Invalid or expired storage link");
  return payload;
}

// Raw bytes are required here, so this router is mounted before express.json().
localStorageRouter.put(
  "/upload",
  express.raw({ type: () => true, limit: MAX_ASSET_SIZE_BYTES }),
  asyncRoute(async (req, res) => {
    const payload = payloadOf(req);
    if (payload.purpose !== "put" || !payload.sellerId) throw unauthorized("Invalid upload link");

    const seller = await usersRepository.findById(payload.sellerId);
    if (!seller || seller.role !== "seller" || seller.status !== "active") throw forbidden();
    if (!isOwnedAssetKey(payload.sellerId, payload.key)) throw forbidden();

    const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (
      bytes.length === 0 ||
      bytes.length > MAX_ASSET_SIZE_BYTES ||
      (payload.sizeBytes !== undefined && bytes.length !== payload.sizeBytes)
    ) {
      throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Uploaded file size does not match");
    }

    await writeLocalFile(payload.key, bytes);
    res.status(204).end();
  }),
);

localStorageRouter.get(
  "/download",
  asyncRoute(async (req, res) => {
    const payload = payloadOf(req);
    if (payload.purpose !== "get" || !payload.buyerId || !payload.productId) {
      throw unauthorized("Invalid download link");
    }
    const buyer = await usersRepository.findById(payload.buyerId);
    if (!buyer || buyer.status !== "active") {
      throw forbidden("This account is blocked. Contact support.");
    }
    // Recheck at read time: a ticket alone never grants access.
    if (!(await ordersRepository.hasPaidOrder(payload.buyerId, payload.productId))) {
      throw forbidden("You need to purchase this product to download it");
    }

    const bytes = await readLocalFile(payload.key);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${fileNameFromKey(payload.key)}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.send(bytes);
  }),
);
