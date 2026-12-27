import { z } from "zod";
import {
  ALLOWED_ASSET_MIME_TYPES,
  FILE_TYPE_FILTERS,
  MAX_ASSET_SIZE_BYTES,
  ROLES,
  SORT_OPTIONS,
} from "./constants.js";

const email = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Must be a valid email address");

const objectIdLike = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Must be a 24-character hex id");

const reason = z.string().trim().min(5).max(1000);

/** The asset is uploaded to a server-issued key before the product is saved. */
export const digitalAssetSchema = z
  .object({
    fileKey: z.string().trim().min(1).max(500),
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.enum(ALLOWED_ASSET_MIME_TYPES),
    sizeBytes: z.number().int().positive().max(MAX_ASSET_SIZE_BYTES),
  })
  .strict();

/** Step 1 of an upload: ask the server for a scoped, short-lived PUT URL. */
export const uploadSignSchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    mimeType: z.enum(ALLOWED_ASSET_MIME_TYPES),
    sizeBytes: z.number().int().positive().max(MAX_ASSET_SIZE_BYTES),
  })
  .strict();

/** Profile updates deliberately exclude role, status and ids. */
export const updateMeSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    avatarUrl: z.string().url().max(500).optional(),
    phone: z.string().trim().max(30).optional(),
    bio: z.string().trim().max(500).optional(),
  })
  .strict();

export const sellerApplicationSchema = z
  .object({
    storeName: z.string().trim().min(2).max(120),
    description: z.string().trim().min(20).max(5000),
    contactEmail: email,
  })
  .strict();

export const categoryCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase hyphenated slug"),
    description: z.string().trim().max(1000).optional(),
    parentId: objectIdLike.optional(),
    imageUrl: z.string().url().max(500).optional(),
  })
  .strict();

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const productCreateSchema = z
  .object({
    categoryId: objectIdLike,
    title: z.string().trim().min(3).max(160),
    shortDescription: z.string().trim().min(10).max(300),
    description: z.string().trim().min(20).max(20000),
    price: z.number().int().nonnegative().max(100_000_000),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    coverImageUrl: z.string().url().max(500).optional(),
    galleryImageUrls: z.array(z.string().url().max(500)).max(10).default([]),
    digitalAsset: digitalAssetSchema,
  })
  .strict();

export const productUpdateSchema = productCreateSchema.partial();

/** Admin moderation decisions. Applications allow an optional reason; product rejections require one. */
export const applicationReviewSchema = z
  .object({
    reason: reason.optional(),
  })
  .strict();

export const productRejectSchema = z
  .object({
    reason,
  })
  .strict();

export const reviewModerationSchema = z
  .object({
    reason,
  })
  .strict();

export const adminUserRoleSchema = z
  .object({
    role: z.enum(ROLES),
  })
  .strict();

export const adminUserStatusSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
  })
  .strict();

export const adminFilterSchema = z
  .object({
    status: z.enum(["pending", "approved", "rejected"]).optional(),
  })
  .strict();

export const adminProductFilterSchema = z
  .object({
    status: z.enum(["draft", "pending_review", "approved", "rejected", "archived"]).optional(),
  })
  .strict();

export const productQuerySchema = z
  .object({
    q: z.string().trim().max(200).optional(),
    category: z.string().trim().max(120).optional(),
    minPrice: z.coerce.number().int().nonnegative().optional(),
    maxPrice: z.coerce.number().int().nonnegative().optional(),
    minRating: z.coerce.number().int().min(1).max(5).optional(),
    fileType: z.enum(FILE_TYPE_FILTERS).optional(),
    tags: z.string().trim().max(300).optional(),
    sort: z.enum(SORT_OPTIONS).default("newest"),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

export const reviewCreateSchema = z
  .object({
    productId: objectIdLike,
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().max(120).optional(),
    body: z.string().trim().min(10).max(5000),
  })
  .strict();

export const reviewUpdateSchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    title: z.string().trim().max(120).optional(),
    body: z.string().trim().min(10).max(5000).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "At least one review field is required");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

/** Used by the manual admin seed script only, never by a public endpoint. */
export const adminSeedSchema = z.object({
  ADMIN_NAME: z.string().trim().min(1).max(80),
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: z.string().min(12),
});
