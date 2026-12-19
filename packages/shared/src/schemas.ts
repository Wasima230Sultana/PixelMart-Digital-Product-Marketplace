import { z } from "zod";
import { SORT_OPTIONS } from "./constants.js";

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

/** Profile updates deliberately exclude role, status and ids. */
export const updateMeSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    avatarUrl: z.string().url().max(500).optional(),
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
  })
  .strict();

export const productUpdateSchema = productCreateSchema.partial();

export const productQuerySchema = z
  .object({
    q: z.string().trim().max(200).optional(),
    category: z.string().trim().max(120).optional(),
    minPrice: z.coerce.number().int().nonnegative().optional(),
    maxPrice: z.coerce.number().int().nonnegative().optional(),
    tags: z.string().trim().max(300).optional(),
    sort: z.enum(SORT_OPTIONS).default("newest"),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

/** Client supplies only a product id — totals are computed server-side. */
export const checkoutSchema = z
  .object({
    productId: objectIdLike,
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
  .strict();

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
