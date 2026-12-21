import { randomUUID } from "node:crypto";
import { ASSET_KEY_PREFIX } from "@pixelmart/shared";

/**
 * Every private object is stored under the seller's own prefix. The key is
 * created on the server, never accepted from a client as an arbitrary path.
 */
export function buildAssetKey(sellerId: string, fileName: string): string {
  const prefix = `${ASSET_KEY_PREFIX}/${sellerId}/`;
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80) || "asset.bin";
  return `${prefix}${randomUUID()}-${safeName}`;
}

/** A product may only reference a file that belongs to its owner. */
export function isOwnedAssetKey(sellerId: string, fileKey: string): boolean {
  const prefix = `${ASSET_KEY_PREFIX}/${sellerId}/`;
  return fileKey.startsWith(prefix) && fileKey.length > prefix.length;
}
