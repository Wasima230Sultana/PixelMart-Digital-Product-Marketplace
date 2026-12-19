import { describe, expect, it } from "vitest";
import { envSchema } from "./env.js";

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
});
