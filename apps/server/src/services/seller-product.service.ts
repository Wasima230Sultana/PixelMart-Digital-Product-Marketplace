import type { SellerProductView } from "@pixelmart/shared";
import type { DigitalAsset, ProductDocument } from "../db/documents.js";
import { isOwnedAssetKey } from "../lib/assets.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { slugify } from "../lib/slug.js";
import { categoriesRepository } from "../repositories/categories.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { requireRole } from "./access.js";

export interface ProductInput {
  categoryId: string;
  title: string;
  shortDescription: string;
  description: string;
  price: number;
  tags: string[];
  coverImageUrl?: string;
  galleryImageUrls: string[];
  digitalAsset: DigitalAsset;
}

const iso = (value: Date): string => new Date(value).toISOString();

export function toProductView(doc: ProductDocument): SellerProductView {
  return {
    id: toIdString(doc._id ?? doc.sellerId),
    title: doc.title,
    slug: doc.slug,
    shortDescription: doc.shortDescription,
    description: doc.description,
    price: doc.price,
    currency: doc.currency,
    categoryId: toIdString(doc.categoryId),
    tags: doc.tags,
    ...(doc.coverImageUrl ? { coverImageUrl: doc.coverImageUrl } : {}),
    galleryImageUrls: doc.galleryImageUrls,
    // The storage key stays internal; owners get the file name only.
    asset: {
      fileName: doc.digitalAsset.fileName,
      mimeType: doc.digitalAsset.mimeType,
      sizeBytes: doc.digitalAsset.sizeBytes,
    },
    status: doc.status,
    ...(doc.rejectionReason ? { rejectionReason: doc.rejectionReason } : {}),
    averageRating: doc.averageRating,
    reviewCount: doc.reviewCount,
    salesCount: doc.salesCount,
    isActive: doc.isActive,
    createdAt: iso(doc.createdAt),
    ...(doc.submittedAt ? { submittedAt: iso(doc.submittedAt) } : {}),
    updatedAt: iso(doc.updatedAt),
    ...(doc.publishedAt ? { publishedAt: iso(doc.publishedAt) } : {}),
  };
}

/** Not-found is returned for another seller's product too — no existence leak. */
async function ownedProduct(sellerId: string, productId: string): Promise<ProductDocument> {
  const product = await productsRepository.findById(productId);
  if (!product || toIdString(product.sellerId) !== sellerId) throw notFound("Product not found");
  return product;
}

async function validateCategory(categoryId: string): Promise<void> {
  const category = await categoriesRepository.findById(categoryId);
  if (!category || !category.isActive) throw badRequest("Category is not available");
}

function validateAsset(sellerId: string, asset: DigitalAsset): void {
  if (!isOwnedAssetKey(sellerId, asset.fileKey)) {
    throw badRequest("Digital file does not belong to this seller");
  }
}

export async function createProduct(
  sellerId: string,
  input: ProductInput,
): Promise<SellerProductView> {
  await requireRole(sellerId, "seller");
  await validateCategory(input.categoryId);
  validateAsset(sellerId, input.digitalAsset);

  const now = new Date();
  const document: ProductDocument = {
    sellerId: toObjectId(sellerId),
    categoryId: toObjectId(input.categoryId),
    title: input.title,
    slug: slugify(input.title),
    shortDescription: input.shortDescription,
    description: input.description,
    price: input.price,
    currency: "USD",
    ...(input.coverImageUrl ? { coverImageUrl: input.coverImageUrl } : {}),
    galleryImageUrls: input.galleryImageUrls,
    tags: input.tags,
    digitalAsset: input.digitalAsset,
    status: "draft",
    averageRating: 0,
    reviewCount: 0,
    salesCount: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  return toProductView(await productsRepository.create(document));
}

export async function listMyProducts(sellerId: string): Promise<SellerProductView[]> {
  await requireRole(sellerId, "seller");
  return (await productsRepository.findBySeller(sellerId)).map(toProductView);
}

export async function getMyProduct(sellerId: string, id: string): Promise<SellerProductView> {
  await requireRole(sellerId, "seller");
  return toProductView(await ownedProduct(sellerId, id));
}

/**
 * Editing price, description or the digital asset of a live product returns
 * it to review (FR-14). Ownership is checked before any field is touched.
 */
export async function updateProduct(
  sellerId: string,
  id: string,
  patch: Partial<ProductInput>,
): Promise<SellerProductView> {
  await requireRole(sellerId, "seller");
  const product = await ownedProduct(sellerId, id);

  const update: Partial<ProductDocument> = {};
  if (patch.categoryId !== undefined) {
    await validateCategory(patch.categoryId);
    update.categoryId = toObjectId(patch.categoryId);
  }
  if (patch.digitalAsset !== undefined) {
    validateAsset(sellerId, patch.digitalAsset);
    update.digitalAsset = patch.digitalAsset;
  }
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.shortDescription !== undefined) update.shortDescription = patch.shortDescription;
  if (patch.description !== undefined) update.description = patch.description;
  if (patch.price !== undefined) update.price = patch.price;
  if (patch.tags !== undefined) update.tags = patch.tags;
  if (patch.coverImageUrl !== undefined) update.coverImageUrl = patch.coverImageUrl;
  if (patch.galleryImageUrls !== undefined) update.galleryImageUrls = patch.galleryImageUrls;

  const materialChange =
    (patch.price !== undefined && patch.price !== product.price) ||
    (patch.description !== undefined && patch.description !== product.description) ||
    (patch.digitalAsset !== undefined &&
      patch.digitalAsset.fileKey !== product.digitalAsset.fileKey);

  if (materialChange && product.status === "approved") {
    update.status = "pending_review";
    update.submittedAt = new Date();
  }

  await productsRepository.updateById(
    id,
    update,
    materialChange && product.status === "approved" ? ["rejectionReason", "publishedAt"] : [],
  );
  return getMyProduct(sellerId, id);
}

/** Draft and rejected products enter the admin queue; approved ones are already live. */
export async function submitProduct(sellerId: string, id: string): Promise<SellerProductView> {
  await requireRole(sellerId, "seller");
  const product = await ownedProduct(sellerId, id);
  if (product.status === "pending_review") {
    if (product.isActive) throw conflict("Product is already awaiting review");
    await productsRepository.updateById(id, { isActive: true, submittedAt: new Date() });
    return getMyProduct(sellerId, id);
  }
  if (product.status === "approved" && product.isActive) {
    throw conflict("Product is already live");
  }

  await productsRepository.updateById(
    id,
    { status: "pending_review", isActive: true, submittedAt: new Date() },
    ["rejectionReason", "publishedAt"],
  );
  return getMyProduct(sellerId, id);
}

/** Soft delete: the document is kept, but never appears publicly again. */
export async function archiveProduct(sellerId: string, id: string): Promise<{ id: string }> {
  await requireRole(sellerId, "seller");
  await ownedProduct(sellerId, id);
  await productsRepository.updateById(id, { isActive: false });
  return { id };
}
