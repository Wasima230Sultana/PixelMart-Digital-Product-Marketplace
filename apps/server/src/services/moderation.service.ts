import type { AdminProductFilter, AdminProductView } from "@pixelmart/shared";
import type { ProductDocument, UserDocument } from "../db/documents.js";
import { conflict, notFound } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { categoriesRepository } from "../repositories/categories.repository.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { reviewsRepository } from "../repositories/reviews.repository.js";
import { usersRepository } from "../repositories/users.repository.js";
import { requireRole } from "./access.js";
import { toProductView } from "./seller-product.service.js";

function toAdminView(
  product: ProductDocument,
  seller?: UserDocument,
  categoryName = "Uncategorized",
): AdminProductView {
  return {
    ...toProductView(product),
    categoryName,
    seller: {
      id: toIdString(product.sellerId),
      name: seller?.displayName ?? "Unknown seller",
      storeName: seller?.sellerProfile?.storeName ?? seller?.displayName ?? "Unknown seller",
      ...(seller?.avatarUrl ? { avatarUrl: seller.avatarUrl } : {}),
    },
  };
}

async function getForAdmin(id: string): Promise<AdminProductView> {
  const product = await productsRepository.findById(id);
  if (!product) throw notFound("Product not found");
  const [seller, category] = await Promise.all([
    usersRepository.findById(toIdString(product.sellerId)),
    categoriesRepository.findById(toIdString(product.categoryId)),
  ]);
  return toAdminView(product, seller ?? undefined, category?.name);
}

async function reviewableProduct(id: string): Promise<ProductDocument> {
  const product = await productsRepository.findById(id);
  if (!product) throw notFound("Product not found");
  if (product.status !== "pending_review") {
    throw conflict("Only products awaiting review can be moderated");
  }
  return product;
}

export async function listProductsForAdmin(
  adminId: string,
  status?: AdminProductFilter,
): Promise<AdminProductView[]> {
  await requireRole(adminId, "admin");
  const products = await productsRepository.findAll(status);
  const [sellers, categories] = await Promise.all([
    usersRepository.findByIds(products.map((product) => product.sellerId)),
    categoriesRepository.findByIds(products.map((product) => product.categoryId)),
  ]);
  const sellersById = new Map(
    sellers.flatMap((seller) => {
      const id = seller._id?.toHexString();
      return id ? [[id, seller] as const] : [];
    }),
  );
  const categoriesById = new Map(
    categories.flatMap((category) => {
      const id = category._id?.toHexString();
      return id ? [[id, category.name] as const] : [];
    }),
  );
  return products.map((product) =>
    toAdminView(
      product,
      sellersById.get(toIdString(product.sellerId)),
      categoriesById.get(toIdString(product.categoryId)),
    ),
  );
}

export async function approveProduct(adminId: string, id: string): Promise<AdminProductView> {
  await requireRole(adminId, "admin");
  const product = await reviewableProduct(id);
  const seller = await usersRepository.findById(toIdString(product.sellerId));
  if (!seller || seller.status !== "active" || seller.role !== "seller") {
    throw conflict("The seller account is not active");
  }

  const now = new Date();
  await productsRepository.updateById(
    id,
    {
      status: "approved",
      reviewedBy: toObjectId(adminId),
      reviewedAt: now,
      publishedAt: now,
      isActive: true,
    },
    ["rejectionReason"],
  );
  return getForAdmin(id);
}

export async function rejectProduct(
  adminId: string,
  id: string,
  reason: string,
): Promise<AdminProductView> {
  await requireRole(adminId, "admin");
  await reviewableProduct(id);

  await productsRepository.updateById(
    id,
    {
      status: "rejected",
      rejectionReason: reason,
      reviewedBy: toObjectId(adminId),
      reviewedAt: new Date(),
    },
    ["publishedAt"],
  );
  return getForAdmin(id);
}

export async function archiveProduct(adminId: string, id: string): Promise<{ id: string }> {
  await requireRole(adminId, "admin");
  const product = await productsRepository.findById(id);
  if (!product) throw notFound("Product not found");
  await productsRepository.updateById(id, { isActive: false });
  return { id };
}

export async function deleteProduct(adminId: string, id: string): Promise<{ id: string }> {
  await requireRole(adminId, "admin");
  const product = await productsRepository.findById(id);
  if (!product) throw notFound("Product not found");

  const [hasOrders, hasReviews] = await Promise.all([
    ordersRepository.hasProductReference(id),
    reviewsRepository.hasProductReference(id),
  ]);
  if (hasOrders || hasReviews) {
    throw conflict("Products with order or review history cannot be deleted; archive the product");
  }

  await productsRepository.deleteById(id);
  return { id };
}
