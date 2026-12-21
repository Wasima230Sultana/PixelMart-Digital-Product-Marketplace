import type { UploadTicket } from "@pixelmart/shared";
import { loadEnv } from "../config/env.js";
import { buildAssetKey } from "../lib/assets.js";
import { getR2Signer, type StorageSigner } from "../lib/r2.js";
import { requireRole } from "./access.js";

export interface UploadInput {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * The browser asks for a short-lived, seller-scoped PUT URL. It never sends a
 * storage key of its own, and the bucket stays private.
 */
export async function issueUploadTicket(
  sellerId: string,
  input: UploadInput,
  signer?: StorageSigner,
): Promise<UploadTicket> {
  await requireRole(sellerId, "seller");
  const activeSigner = signer ?? getR2Signer();
  const expiresIn = loadEnv().SIGNED_URL_TTL_SECONDS;
  const fileKey = buildAssetKey(sellerId, input.fileName);
  const uploadUrl = await activeSigner.signPut(fileKey, input.mimeType, expiresIn);
  return { fileKey, uploadUrl, method: "PUT", expiresIn };
}
