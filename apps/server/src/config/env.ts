import { resolve } from "node:path";
import dotenv from "dotenv";
import { z } from "zod";
import { ERROR_CODES } from "@pixelmart/shared";
import { AppError } from "../lib/errors.js";

// Load the repository-root .env first, then allow a workspace-local override.
dotenv.config({ path: resolve(process.cwd(), "../../.env") });
dotenv.config();

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(4000),
  LOG_LEVEL: z.string().trim().min(1).default("info"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  BETTER_AUTH_URL: z.string().url().optional(),
  CORS_ORIGIN: z.string().trim().min(1).default("http://localhost:3000"),

  MONGODB_URI: z.string().trim().min(1).optional(),
  MONGODB_DB: z.string().trim().min(1).default("pixelmart"),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_SUCCESS_URL: z.string().optional(),
  STRIPE_CANCEL_URL: z.string().optional(),
  STRIPE_FAILED_URL: z.string().optional(),

  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_ENDPOINT: z.string().optional(),
  SIGNED_URL_TTL_SECONDS: z.coerce.number().int().positive().default(300),

  /**
   * Private file storage. `local` is development-only and writes outside the
   * web app's public directory. Anything not explicitly set defaults to R2
   * outside development so production can never silently use local disk.
   */
  STORAGE_PROVIDER: z.enum(["local", "r2"]).optional(),
  LOCAL_STORAGE_DIR: z.string().trim().min(1).optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.5-flash-lite"),

  ADMIN_NAME: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

export function loadEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${detail}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

/** Fails fast when a required secret/config value is missing. */
export function requireEnv<K extends keyof Env>(key: K, env: Env = loadEnv()): NonNullable<Env[K]> {
  const value = env[key];
  if (value === undefined || value === "") {
    throw new AppError(
      500,
      ERROR_CODES.CONFIG_MISSING,
      `Missing required environment variable: ${String(key)}`,
    );
  }
  return value as NonNullable<Env[K]>;
}
