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
  /** Public origin of the Express API (used for signed storage links behind a proxy). */
  PUBLIC_API_URL: z.string().url().optional(),
  CORS_ORIGIN: z.string().trim().min(1).default("http://localhost:3000"),
  /** Set "true" when web and API live on different top-level domains in production. */
  COOKIE_CROSS_SITE: z.string().optional(),

  MONGODB_URI: z.string().trim().min(1).optional(),
  MONGODB_DB: z.string().trim().min(1).default("pixelmart"),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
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
   * Private file storage. `local` writes to LOCAL_STORAGE_DIR outside the web
   * app's public directory and works in every environment (including production
   * with a persistent volume). `r2` is optional and only used if explicitly set.
   */
  STORAGE_PROVIDER: z.enum(["local", "r2"]).default("local"),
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

/** Strict comma-separated origins; never allow a wildcard with credentials. */
export function corsOrigins(env: Env = loadEnv()): string[] {
  return env.CORS_ORIGIN.split(",").map((origin) => {
    const clean = origin.trim().replace(/\/+$/, "");
    if (clean.includes("*")) {
      throw new Error("CORS_ORIGIN must be explicit http(s) origins, not a wildcard");
    }
    let parsed: URL;
    try {
      parsed = new URL(clean);
    } catch {
      throw new Error(`Invalid CORS_ORIGIN entry: ${clean}`);
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error(`Invalid CORS_ORIGIN entry: ${clean}`);
    }
    return clean;
  });
}

/** Called at server startup so production never starts with unsafe/missing config. */
export function assertProductionConfig(env: Env = loadEnv()): void {
  const required = [
    "MONGODB_URI",
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
    "STRIPE_SECRET_KEY",
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  ] as const;
  const missing: string[] = [...required.filter((key) => !env[key])];
  if (env.STORAGE_PROVIDER === "local" && !env.LOCAL_STORAGE_DIR) missing.push("LOCAL_STORAGE_DIR");
  if (env.STORAGE_PROVIDER === "r2") {
    for (const key of ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"] as const) {
      if (!env[key]) missing.push(key);
    }
  }
  if (missing.length > 0) {
    throw new Error(`Production is missing required environment variables: ${missing.join(", ")}`);
  }
  corsOrigins(env);
  for (const url of [env.APP_URL, env.BETTER_AUTH_URL!, env.PUBLIC_API_URL ?? ""]) {
    if (!url) continue;
    const parsed = new URL(url);
    const local = ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !local) {
      throw new Error(`Production URLs must use HTTPS: ${url}`);
    }
  }
}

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

/** Public origin used for browser-reachable links emitted by the API. */
export function publicApiUrl(env: Env = loadEnv()): string {
  return (env.PUBLIC_API_URL ?? env.BETTER_AUTH_URL ?? env.APP_URL).replace(/\/+$/, "");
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
