import type { UploadTicket } from "@pixelmart/shared";
import { buildAssetKey } from "../lib/assets.js";
import { requireRole } from "./access.js";

export interface UploadInput {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * File storage is currently disabled. Keep the existing product asset contract
 * by issuing a seller-scoped metadata key, but return no upload destination.
 */
export async function issueUploadTicket(
  sellerId: string,
  input: UploadInput,
): Promise<UploadTicket> {
  await requireRole(sellerId, "seller");
  const fileKey = buildAssetKey(sellerId, input.fileName);
  return { fileKey, uploadUrl: null, method: "PUT", expiresIn: 0 };
}
