import { createHmac, timingSafeEqual } from "node:crypto";

export type StoragePurpose = "put" | "get";

/**
 * Short-lived capability token. It is signed with the server secret, so a
 * browser can use it like a pre-signed URL without receiving any permanent
 * or public file path.
 */
export interface StorageTokenPayload {
  purpose: StoragePurpose;
  key: string;
  /** Unix seconds. */
  exp: number;
  sellerId?: string;
  buyerId?: string;
  productId?: string;
  sizeBytes?: number;
}

function signature(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function createStorageToken(payload: StorageTokenPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signature(body, secret)}`;
}

/** Returns null for malformed, tampered or expired tokens. */
export function verifyStorageToken(token: string, secret: string): StorageTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [body, mac] = parts as [string, string];
  const expected = signature(body, secret);
  const actualBytes = Buffer.from(mac);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length) return null;
  if (!timingSafeEqual(actualBytes, expectedBytes)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as StorageTokenPayload;
    if (!payload || typeof payload !== "object") return null;
    if (payload.purpose !== "put" && payload.purpose !== "get") return null;
    if (typeof payload.key !== "string" || !payload.key) return null;
    if (typeof payload.exp !== "number" || payload.exp <= Math.floor(Date.now() / 1000))
      return null;
    return payload;
  } catch {
    return null;
  }
}
