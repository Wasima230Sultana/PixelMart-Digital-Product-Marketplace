import type { AdminProductView, ProductStatus } from "@pixelmart/shared";
import type { ProductDocument, UserDocument } from "../db/documents.js";
import { conflict, notFound } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { productsRepository } from "../repositories/products.repository.js";
import { usersRepository } from "../repositories/users.repository.js";
import { requireRole } from "./access.js";
import { toProductView } from "./seller-product.service.js";

function toAdminView(product: ProductDocument, seller?: UserDocument): AdminProductView {
  return {
    ...toProductView(product),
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
  const seller = await usersRepository.findById(toIdString(product.sellerId));
  return toAdminView(product, seller ?? undefined);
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
  status?: ProductStatus,
): Promise<AdminProductView[]> {
  await requireRole(adminId, "admin");
  const products = await productsRepository.findAll(status);
  const sellers = await usersRepository.findByIds(products.map((product) => product.sellerId));
  const byId = new Map(
    sellers.flatMap((seller) => {
      const id = seller._id?.toHexString();
      return id ? [[id, seller] as const] : [];
    }),
  );
  return products.map((product) => toAdminView(product, byId.get(toIdString(product.sellerId))));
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
