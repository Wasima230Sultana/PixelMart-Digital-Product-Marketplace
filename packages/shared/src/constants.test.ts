import { describe, expect, it } from "vitest";
import {
  hasPermission,
  ROLES,
  ROLE_PERMISSIONS,
  CURRENCY,
} from "./constants.js";
import { checkoutSchema, updateMeSchema } from "./schemas.js";

describe("role model", () => {
  it("has exactly three roles", () => {
    expect(ROLES).toEqual(["admin", "seller", "buyer"]);
  });

  it("keeps capabilities strict and single-purpose", () => {
    expect(hasPermission("buyer", "order:create")).toBe(true);
    expect(hasPermission("seller", "order:create")).toBe(false);
    expect(hasPermission("admin", "order:create")).toBe(false);
    expect(hasPermission("buyer", "product:create")).toBe(false);
    expect(hasPermission("seller", "product:create")).toBe(true);
    expect(hasPermission("admin", "product:approve")).toBe(true);
  });

  it("grants every permission to exactly the roles that define it", () => {
    for (const role of ROLES) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        expect(hasPermission(role, permission)).toBe(true);
      }
    }
    expect(CURRENCY).toBe("USD");
  });
});

describe("public input schemas", () => {
  it("rejects role escalation attempts", () => {
    expect(updateMeSchema.safeParse({ role: "admin" }).success).toBe(false);
    expect(
      updateMeSchema.safeParse({ displayName: "Ada", role: "admin" }).success,
    ).toBe(false);
  });

  it("accepts a product id only for checkout (no client prices)", () => {
    const productId = "507f1f77bcf86cd799439012";
    expect(checkoutSchema.safeParse({ productId }).success).toBe(true);
    expect(
      checkoutSchema.safeParse({ productId, total: 1, currency: "USD" }).success,
    ).toBe(false);
  });
});
