import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { loadEnv, requireEnv } from "../config/env.js";

/** Extra context a local provider needs to scope its signed URLs. R2 ignores it. */
export interface StorageContext {
  sellerId?: string;
  buyerId?: string;
  productId?: string;
  sizeBytes?: number;
}

/** Small injectable surface so permission tests never need real R2. */
export interface StorageSigner {
  signPut(
    key: string,
    contentType: string,
    expiresIn: number,
    context?: StorageContext,
  ): Promise<string>;
  signGet(key: string, expiresIn: number, context?: StorageContext): Promise<string>;
}

let cached: StorageSigner | undefined;

/**
 * Cloudflare R2 is S3-compatible. Region "auto" is required by R2; the
 * endpoint can be supplied directly or derived from the account id.
 * Missing configuration fails loudly — no fake or public URLs are ever made.
 */
export function getR2Signer(): StorageSigner {
  if (cached) return cached;
  const env = loadEnv();
  const accountId = env.R2_ACCOUNT_ID;
  const endpoint =
    env.R2_ENDPOINT ??
    `https://${requireEnv("R2_ACCOUNT_ID", { ...env, R2_ACCOUNT_ID: accountId })}.r2.cloudflarestorage.com`;
  const client = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID", env),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY", env),
    },
  });
  const bucket = requireEnv("R2_BUCKET_NAME", env);

  cached = {
    signPut: (key, contentType, expiresIn) =>
      getSignedUrl(
        client,
        new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
        { expiresIn },
      ),
    signGet: (key, expiresIn) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn }),
  };
  return cached;
}
