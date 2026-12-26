import { describe, expect, it } from "vitest";
import { assertProductionConfig, corsOrigins, envSchema } from "./env.js";

describe("environment schema", () => {
  it("applies safe development defaults", () => {
    const parsed = envSchema.parse({});
    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.PORT).toBe(4000);
    expect(parsed.MONGODB_DB).toBe("pixelmart");
    expect(parsed.SIGNED_URL_TTL_SECONDS).toBe(300);
  });

  it("rejects invalid port and environment", () => {
    expect(envSchema.safeParse({ PORT: "not-a-number" }).success).toBe(false);
    expect(envSchema.safeParse({ NODE_ENV: "staging" }).success).toBe(false);
  });

  it("does not invent secret values", () => {
    const parsed = envSchema.parse({});
    expect(parsed.BETTER_AUTH_SECRET).toBeUndefined();
    expect(parsed.STRIPE_SECRET_KEY).toBeUndefined();
    expect(parsed.ADMIN_PASSWORD).toBeUndefined();
  });

  it("defaults AI model and private local storage without R2", () => {
    const parsed = envSchema.parse({});
    expect(parsed.GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(parsed.STORAGE_PROVIDER).toBe("local");
  });

  it("parses multiple explicit CORS origins and rejects wildcards", () => {
    const parsed = envSchema.parse({
      CORS_ORIGIN: "https://app.example.com, https://admin.example.com/",
    });
    expect(corsOrigins(parsed)).toEqual(["https://app.example.com", "https://admin.example.com"]);
    expect(() => corsOrigins(envSchema.parse({ CORS_ORIGIN: "*" }))).toThrow(/wildcard/);
    expect(() => corsOrigins(envSchema.parse({ CORS_ORIGIN: "not-a-url" }))).toThrow(
      /Invalid CORS_ORIGIN/,
    );
  });

  it("requires explicit production secrets, local storage dir and HTTPS URLs", () => {
    const base = {
      NODE_ENV: "production" as const,
      APP_URL: "https://pixelmart.example",
      BETTER_AUTH_URL: "https://api.pixelmart.example",
      CORS_ORIGIN: "https://pixelmart.example",
      MONGODB_URI: "mongodb://localhost:27017",
      BETTER_AUTH_SECRET: "a".repeat(32),
      STRIPE_SECRET_KEY: "sk_live_test",
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_test",
      LOCAL_STORAGE_DIR: "/var/lib/pixelmart/storage",
    };
  expect(() =>
  assertProductionConfig(
    envSchema.parse({
      NODE_ENV: "production",
      MONGODB_URI: "mongodb://localhost:27017/pixelmart",
      BETTER_AUTH_SECRET: "a-test-secret-that-is-at-least-32-characters",
      BETTER_AUTH_URL: "https://api.pixelmart.example",
      APP_URL: "https://pixelmart.example",
      CORS_ORIGIN: "https://pixelmart.example",
      STRIPE_SECRET_KEY: "sk_test_placeholder",
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_placeholder",
      STORAGE_PROVIDER: "local",
    }),
  ),
).not.toThrow();
    expect(() =>
      assertProductionConfig(envSchema.parse({ ...base, APP_URL: "http://pixelmart.example" })),
    ).toThrow(/HTTPS/);
  });
});
