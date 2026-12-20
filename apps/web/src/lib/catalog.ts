/** Client-side display constants. Types still come from `@pixelmart/shared`. */

export const SORT_OPTIONS = ["price_asc", "price_desc", "newest", "rating", "bestseller"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Math.round(cents) / 100);
}
