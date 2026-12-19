import { CURRENCY } from "./constants.js";

/**
 * Deterministic key used with a partial unique Mongo index (status: paid)
 * to enforce at most one paid purchase of a product per buyer.
 */
export function buildPurchaseKey(buyerId: string, productId: string): string {
  return `${buyerId}:${productId}`;
}

export interface OwnershipLike {
  buyerId: string;
  status: string;
  items: ReadonlyArray<{ productId: string }>;
}

/** Ownership is established only by a paid order containing the product. */
export function isProductOwnedBy(
  order: OwnershipLike,
  buyerId: string,
  productId: string,
): boolean {
  return (
    order.buyerId === buyerId &&
    order.status === "paid" &&
    order.items.some((item) => item.productId === productId)
  );
}

/** Prices are always integer USD cents, computed on the server. */
export function centsToUsd(cents: number): number {
  return Math.round(cents) / 100;
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CURRENCY,
  }).format(centsToUsd(cents));
}
