import { loadEnv, publicApiUrl, requireEnv } from "../config/env.js";
import { getR2Signer, type StorageContext, type StorageSigner } from "./r2.js";
import { createStorageToken } from "./storage-token.js";
import { notFound } from "./errors.js";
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
  const baseUrl = publicApiUrl(env);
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
/**
 * Vercel production does not provide persistent local file storage.
 * Keep digital-file operations disabled until persistent private storage
 * is configured.
 */
export function assertDigitalFileStorageEnabled(): void {
  if (loadEnv().NODE_ENV === "production") {
    throw notFound("Digital file storage is disabled in production");
  }
}
/**
 * Private local disk is the default in every environment; R2 is opt-in via
 * `STORAGE_PROVIDER=r2`. Both keep digital files off any public path.
 */
export function getStorage(): SelectedStorage {
  const env = loadEnv();
  const name: StorageProviderName = env.STORAGE_PROVIDER;

  if (!cached || cached.name !== name) {
    cached = { name, signer: name === "local" ? localSigner() : getR2Signer() };
  }
  return cached;
}
