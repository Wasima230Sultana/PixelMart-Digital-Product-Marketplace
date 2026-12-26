import type { AdminCategoryView } from "@pixelmart/shared";
import type { CategoryDocument } from "../db/documents.js";
import { badRequest, conflict, isMongoDuplicateKey, notFound } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { categoriesRepository } from "../repositories/categories.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { requireRole } from "./access.js";

export interface CategoryInput {
  name: string;
  slug: string;
  description?: string;
  parentId?: string;
  imageUrl?: string;
}

function toView(doc: CategoryDocument, productCount: number): AdminCategoryView {
  return {
    id: toIdString(doc._id ?? doc.slug),
    name: doc.name,
    slug: doc.slug,
    ...(doc.description ? { description: doc.description } : {}),
    ...(doc.parentId ? { parentId: toIdString(doc.parentId) } : {}),
    ...(doc.imageUrl ? { imageUrl: doc.imageUrl } : {}),
    isActive: doc.isActive,
    productCount,
  };
}

async function activeProductCounts(): Promise<Map<string, number>> {
  const products = await productsRepository.findAll();
  const counts = new Map<string, number>();
  for (const product of products) {
    if (product.status !== "approved" || !product.isActive) continue;
    const key = toIdString(product.categoryId);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

async function validateParent(parentId?: string, selfId?: string): Promise<void> {
  if (!parentId) return;
  if (parentId === selfId) throw badRequest("A category cannot be its own parent");
  const parent = await categoriesRepository.findById(parentId);
  if (!parent || !parent.isActive) throw badRequest("Parent category is not available");
}

export async function listCategoriesForAdmin(adminId: string): Promise<AdminCategoryView[]> {
  await requireRole(adminId, "admin");
  const [categories, counts] = await Promise.all([
    categoriesRepository.findAll(),
    activeProductCounts(),
  ]);
  return categories.map((category) =>
    toView(category, counts.get(toIdString(category._id ?? "")) ?? 0),
  );
}

export async function createCategory(
  adminId: string,
  input: CategoryInput,
): Promise<AdminCategoryView> {
  await requireRole(adminId, "admin");
  await validateParent(input.parentId);
  const now = new Date();
  const document: CategoryDocument = {
    name: input.name,
    slug: input.slug,
    ...(input.description ? { description: input.description } : {}),
    ...(input.parentId ? { parentId: toObjectId(input.parentId) } : {}),
    ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  try {
    return toView(await categoriesRepository.create(document), 0);
  } catch (error) {
    if (isMongoDuplicateKey(error)) throw conflict("That slug is already in use");
    throw error;
  }
}

export async function updateCategory(
  adminId: string,
  id: string,
  patch: Partial<CategoryInput>,
): Promise<AdminCategoryView> {
  await requireRole(adminId, "admin");
  const existing = await categoriesRepository.findById(id);
  if (!existing || !existing._id) throw notFound("Category not found");
  await validateParent(patch.parentId, id);

  const documentPatch: Partial<CategoryDocument> = {
    name: patch.name,
    slug: patch.slug,
    description: patch.description,
    imageUrl: patch.imageUrl,
  };
  if (patch.parentId) documentPatch.parentId = toObjectId(patch.parentId);

  try {
    await categoriesRepository.updateById(id, documentPatch);
  } catch (error) {
    if (isMongoDuplicateKey(error)) throw conflict("That slug is already in use");
    throw error;
  }

  const updated = await categoriesRepository.findById(id);
  const counts = await activeProductCounts();
  return toView(updated ?? existing, counts.get(id) ?? 0);
}

export async function deactivateCategory(adminId: string, id: string): Promise<{ id: string }> {
  await requireRole(adminId, "admin");
  const existing = await categoriesRepository.findById(id);
  if (!existing) throw notFound("Category not found");
  await categoriesRepository.deactivate(id);
  return { id };
}

export async function activateCategory(adminId: string, id: string): Promise<{ id: string }> {
  await requireRole(adminId, "admin");
  const existing = await categoriesRepository.findById(id);
  if (!existing) throw notFound("Category not found");
  if (existing.parentId) {
    await validateParent(existing.parentId.toHexString(), id);
  }
  await categoriesRepository.activate(id);
  return { id };
}
