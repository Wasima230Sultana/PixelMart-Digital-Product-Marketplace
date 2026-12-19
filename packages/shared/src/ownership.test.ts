import { describe, expect, it } from "vitest";
import {
  buildPurchaseKey,
  centsToUsd,
  formatUsd,
  isProductOwnedBy,
} from "./ownership.js";

const buyerId = "507f1f77bcf86cd799439011";
const productId = "507f1f77bcf86cd799439012";

describe("buildPurchaseKey", () => {
  it("is deterministic and separator-delimited", () => {
    expect(buildPurchaseKey(buyerId, productId)).toBe(`${buyerId}:${productId}`);
  });
});

describe("isProductOwnedBy", () => {
  it("is true only for a paid order of the same buyer containing the product", () => {
    expect(
      isProductOwnedBy(
        {
          buyerId,
          status: "paid",
          items: [{ productId }],
        },
        buyerId,
        productId,
      ),
    ).toBe(true);
  });

  it("rejects pending, failed and refunded orders", () => {
    for (const status of ["pending_payment", "failed", "refunded"]) {
      expect(
        isProductOwnedBy(
          { buyerId, status, items: [{ productId }] },
          buyerId,
          productId,
        ),
      ).toBe(false);
    }
  });

  it("rejects another buyer and another product", () => {
    const paid = { buyerId, status: "paid", items: [{ productId }] };
    expect(
      isProductOwnedBy(paid, "507f1f77bcf86cd799439099", productId),
    ).toBe(false);
    expect(
      isProductOwnedBy(paid, buyerId, "507f1f77bcf86cd799439099"),
    ).toBe(false);
  });
});

describe("currency helpers", () => {
  it("converts integer cents to USD", () => {
    expect(centsToUsd(12345)).toBe(123.45);
    expect(formatUsd(12345)).toBe("$123.45");
  });
});
