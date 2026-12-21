import { ERROR_CODES } from "@pixelmart/shared";
import { loadEnv, requireEnv } from "../config/env.js";
import { AppError } from "./errors.js";
import { getR2Signer, type StorageContext, type StorageSigner } from "./r2.js";
import { createStorageToken } from "./storage-token.js";

export type StorageProviderName = "local" | "r2";

export interface SelectedStorage {
  name: StorageProviderName;
  signer: StorageSigner;
}

const expOf = (expiresIn: number): number => Math.floor(Date.now() / 1000) + expiresIn;

/**
 * Local URLs point at our own short-lived, signed API endpoints — never at a
 * static/public path. The file itself stays on private disk.
 */
function localSigner(): StorageSigner {
  const env = loadEnv();
  const baseUrl = requireEnv("BETTER_AUTH_URL", env).replace(/\/+$/, "");
  const secret = requireEnv("BETTER_AUTH_SECRET", env);

  return {
    signPut: async (key, contentType, expiresIn, context?: StorageContext) => {
      const token = createStorageToken(
        {
          purpose: "put",
          key,
          exp: expOf(expiresIn),
          sellerId: context?.sellerId,
          sizeBytes: context?.sizeBytes,
        },
        secret,
      );
      return `${baseUrl}/api/storage/upload?token=${encodeURIComponent(token)}`;
    },
    signGet: async (key, expiresIn, context?: StorageContext) => {
      const token = createStorageToken(
        {
          purpose: "get",
          key,
          exp: expOf(expiresIn),
          buyerId: context?.buyerId,
          productId: context?.productId,
        },
        secret,
      );
      return `${baseUrl}/api/storage/download?token=${encodeURIComponent(token)}`;
    },
  };
}

let cached: SelectedStorage | undefined;

/** `local` is development-only; production always uses R2. */
export function getStorage(): SelectedStorage {
  const env = loadEnv();
  const name: StorageProviderName =
    env.STORAGE_PROVIDER ?? (env.NODE_ENV === "development" ? "local" : "r2");

  if (name === "local" && env.NODE_ENV !== "development") {
    throw new AppError(
      500,
      ERROR_CODES.CONFIG_MISSING,
      "Local file storage is only available in development",
    );
  }

  if (!cached || cached.name !== name) {
    cached = { name, signer: name === "local" ? localSigner() : getR2Signer() };
  }
  return cached;
}
