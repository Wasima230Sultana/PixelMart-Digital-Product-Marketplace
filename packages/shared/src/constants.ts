/** Exactly three roles. Roles are single-purpose (a buyer only buys). */
export const ROLES = ["admin", "seller", "buyer"] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["active", "suspended", "pending"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PRODUCT_STATUSES = ["draft", "pending_review", "approved", "rejected"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const ORDER_STATUSES = ["pending_payment", "paid", "failed", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const APPLICATION_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const REVIEW_STATUSES = ["visible", "hidden"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const CURRENCY = "USD" as const;

export const SORT_OPTIONS = ["price_asc", "price_desc", "newest", "rating", "bestseller"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const PERMISSIONS = [
  "product:read",
  "product:create",
  "product:update:own",
  "product:delete:own",
  "product:submit:own",
  "product:approve",
  "category:manage",
  "application:create",
  "application:review",
  "order:create",
  "order:read:own",
  "order:read:all",
  "download:read",
  "review:create",
  "review:manage:own",
  "review:hide",
  "user:suspend",
  "upload:create",
  "dashboard:read:admin",
  "dashboard:read:seller",
  "dashboard:read:buyer",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Strict, non-overlapping capability sets. */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  buyer: [
    "product:read",
    "application:create",
    "order:create",
    "order:read:own",
    "download:read",
    "review:create",
    "review:manage:own",
    "dashboard:read:buyer",
  ],
  seller: [
    "product:read",
    "product:create",
    "product:update:own",
    "product:delete:own",
    "product:submit:own",
    "upload:create",
    "dashboard:read:seller",
  ],
  admin: [
    "product:read",
    "product:approve",
    "category:manage",
    "application:review",
    "order:read:all",
    "review:hide",
    "user:suspend",
    "dashboard:read:admin",
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  ALREADY_OWNED: "ALREADY_OWNED",
  RATE_LIMITED: "RATE_LIMITED",
  INVALID_TOKEN: "INVALID_TOKEN",
  TOKEN_EXPIRED: "TOKEN_EXPIRED",
  ACCOUNT_BLOCKED: "ACCOUNT_BLOCKED",
  OWNERSHIP_VIOLATION: "OWNERSHIP_VIOLATION",
  INTERNAL_ERROR: "INTERNAL_ERROR",
  CONFIG_MISSING: "CONFIG_MISSING",
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** R2 signed download URL lifetime, in seconds (assumption A4). */
export const SIGNED_URL_TTL_SECONDS = 300;

/**
 * Private digital assets are limited to a small, explicit allowlist. The
 * server issues the signed PUT URL; the browser never chooses a storage key.
 */
export const ALLOWED_ASSET_MIME_TYPES = [
  "application/zip",
  "application/x-zip-compressed",
  "application/pdf",
  "application/epub+zip",
  "text/plain",
  "application/octet-stream",
] as const;
export type AllowedAssetMimeType = (typeof ALLOWED_ASSET_MIME_TYPES)[number];

/** 100 MiB upper bound for a single digital product file. */
export const MAX_ASSET_SIZE_BYTES = 100 * 1024 * 1024;

/** Prefix of every seller-owned R2 object key (`sellers/<id>/...`). */
export const ASSET_KEY_PREFIX = "sellers";

/** User-facing file-type filter values, mapped to private asset MIME types. */
export const FILE_TYPE_FILTERS = ["zip", "pdf", "epub", "text", "other"] as const;
export type FileTypeFilter = (typeof FILE_TYPE_FILTERS)[number];

export const FILE_TYPE_MIMES: Record<FileTypeFilter, readonly string[]> = {
  zip: ["application/zip", "application/x-zip-compressed"],
  pdf: ["application/pdf"],
  epub: ["application/epub+zip"],
  text: ["text/plain"],
  other: ["application/octet-stream"],
};

export function fileTypeOf(mimeType: string): FileTypeFilter {
  const found = FILE_TYPE_FILTERS.find((type) => FILE_TYPE_MIMES[type].includes(mimeType));
  return found ?? "other";
}
