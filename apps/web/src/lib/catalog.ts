/** Client-side display constants. Types still come from `@pixelmart/shared`. */

// Kept in sync with @pixelmart/shared. Local copies avoid pulling the
// workspace package's runtime entry into the Turbopack client bundle.
export const SORT_OPTIONS = ["price_asc", "price_desc", "newest", "rating", "bestseller"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const FILE_TYPE_FILTERS = ["zip", "pdf", "epub", "text", "other"] as const;
export type FileTypeFilter = (typeof FILE_TYPE_FILTERS)[number];

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Math.round(cents) / 100);
}
