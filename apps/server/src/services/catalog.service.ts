import type { Request } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import {
  FILE_TYPE_MIMES,
  fileTypeOf,
  productQuerySchema,
  type CategorySummary,
  type CreatorSummary,
  type HighlightsResponse,
  type OwnReviewSummary,
  type ProductDetail,
  type ProductListResponse,
  type ProductSummary,
  type PublicSeller,
  type ReviewSummary,
} from "@pixelmart/shared";
import { optionalAuthenticate } from "../auth/verify.js";
import type {
  CategoryDocument,
  ProductDocument,
  ReviewDocument,
  UserDocument,
} from "../db/documents.js";
import { notFound } from "../lib/errors.js";
import { toIdString } from "../lib/ids.js";
import { categoriesRepository } from "../repositories/categories.repository.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { reviewsRepository } from "../repositories/reviews.repository.js";
import { usersRepository } from "../repositories/users.repository.js";

type ProductQuery = z.infer<typeof productQuerySchema>;

const SORTS = {
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  rating: { averageRating: -1, reviewCount: -1 },
  bestseller: { salesCount: -1, createdAt: -1 },
} as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sellerOf(user: UserDocument | undefined): PublicSeller {
  return {
    id: user?._id?.toHexString() ?? "",
    name: user?.displayName ?? "PixelMart seller",
    storeName: user?.sellerProfile?.storeName ?? user?.displayName ?? "PixelMart seller",
    ...(user?.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
  };
}

function sellerMap(users: UserDocument[]): Map<string, UserDocument> {
  return new Map(
    users.flatMap((user) => {
      const id = user._id?.toHexString();
      return id ? [[id, user] as const] : [];
    }),
  );
}

export function toSummary(
  product: ProductDocument,
  sellers: Map<string, UserDocument>,
): ProductSummary {
  const sellerId = toIdString(product.sellerId);
  return {
    id: toIdString(product._id ?? product.sellerId),
    slug: product.slug,
    title: product.title,
    shortDescription: product.shortDescription,
    price: product.price,
    currency: product.currency,
    ...(product.coverImageUrl ? { coverImageUrl: product.coverImageUrl } : {}),
    tags: product.tags,
    fileType: fileTypeOf(product.digitalAsset.mimeType),
    averageRating: product.averageRating,
    reviewCount: product.reviewCount,
    salesCount: product.salesCount,
    createdAt: new Date(product.createdAt).toISOString(),
    seller: sellerOf(sellers.get(sellerId)),
  };
}

function toReview(
  review: ReviewDocument,
  buyers: Map<string, UserDocument>,
  products: Map<string, ProductDocument>,
): ReviewSummary {
  const buyer = buyers.get(toIdString(review.buyerId));
  const product = products.get(toIdString(review.productId));
  return {
    id: toIdString(review._id ?? review.productId),
    productId: toIdString(review.productId),
    ...(product ? { productTitle: product.title, productSlug: product.slug } : {}),
    buyerName: buyer?.displayName ?? "Verified buyer",
    rating: review.rating,
    ...(review.title ? { title: review.title } : {}),
    body: review.body,
    createdAt: new Date(review.createdAt).toISOString(),
  };
}

/** Only approved, active products from active sellers are ever public. */
export async function publicFilter(): Promise<Filter<ProductDocument>> {
  const sellers = await usersRepository.findActiveSellers();
  return {
    status: "approved",
    isActive: true,
    sellerId: { $in: sellers.flatMap((user) => (user._id ? [user._id] : [])) },
  };
}

async function loadSellers(products: ProductDocument[]): Promise<Map<string, UserDocument>> {
  return sellerMap(await usersRepository.findByIds(products.map((product) => product.sellerId)));
}

/** Reusable DTO mapper for any approved-product list (catalog, highlights, AI). */
export async function toPublicSummaries(products: ProductDocument[]): Promise<ProductSummary[]> {
  const sellers = await loadSellers(products);
  return products.map((product) => toSummary(product, sellers));
}

export async function listProducts(query: ProductQuery): Promise<ProductListResponse> {
  const filter = await publicFilter();

  if (query.q) {
    const pattern = new RegExp(escapeRegExp(query.q), "i");
    filter.$or = [{ title: pattern }, { shortDescription: pattern }, { tags: pattern }];
  }

  if (query.category) {
    const category = await categoriesRepository.findBySlug(query.category);
    if (!category?._id)
      return { items: [], total: 0, page: query.page, limit: query.limit, totalPages: 1 };
    filter.categoryId = category._id;
  }

  const price: { $gte?: number; $lte?: number } = {};
  if (query.minPrice !== undefined) price.$gte = query.minPrice;
  if (query.maxPrice !== undefined) price.$lte = query.maxPrice;
  if (Object.keys(price).length > 0) filter.price = price;

  if (query.minRating !== undefined) filter.averageRating = { $gte: query.minRating };

  if (query.fileType) {
    filter["digitalAsset.mimeType"] = { $in: [...FILE_TYPE_MIMES[query.fileType]] };
  }

  if (query.tags) {
    const tags = query.tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (tags.length > 0) filter.tags = { $in: tags };
  }

  const [products, total] = await Promise.all([
    productsRepository
      .findPublic(filter)
      .sort(SORTS[query.sort])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    productsRepository.countPublic(filter),
  ]);
  const sellers = await loadSellers(products);

  return {
    items: products.map((product) => toSummary(product, sellers)),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

export async function getHighlights(): Promise<HighlightsResponse> {
  const filter = await publicFilter();
  const [featured, trending] = await Promise.all([
    productsRepository
      .findPublic(filter)
      .sort({ averageRating: -1, reviewCount: -1, createdAt: -1 })
      .limit(6)
      .toArray(),
    productsRepository
      .findPublic({ ...filter, salesCount: { $gt: 0 } })
      .sort({ salesCount: -1, averageRating: -1, reviewCount: -1, createdAt: -1 })
      .limit(8)
      .toArray(),
  ]);
  const sellers = await loadSellers([...featured, ...trending]);
  return {
    featured: featured.map((product) => toSummary(product, sellers)),
    trending: trending.map((product) => toSummary(product, sellers)),
  };
}

export async function getProductBySlug(slug: string, req?: Request): Promise<ProductDetail> {
  const product = await productsRepository.findBySlug(slug);
  if (!product || !product._id) throw notFound("Product not found");

  // A non-public product must be indistinguishable from a missing one.
  const seller = await usersRepository.findByIds([product.sellerId]);
  if (
    product.status !== "approved" ||
    !product.isActive ||
    seller[0]?.status !== "active" ||
    seller[0]?.role !== "seller"
  ) {
    throw notFound("Product not found");
  }

  const category = await categoriesRepository.findById(product.categoryId.toHexString());
  const reviews = await reviewsRepository.findVisibleByProduct(product._id.toHexString());
  const [buyers, reviewedProducts] = await Promise.all([
    usersRepository.findByIds(reviews.map((review) => review.buyerId)),
    productsRepository.findByIds(reviews.map((review) => review.productId)),
  ]);
  const reviewedProductMap = new Map(
    reviewedProducts.flatMap((item) => {
      const id = item._id?.toHexString();
      return id ? [[id, item] as const] : [];
    }),
  );
  const reviewSenders = sellerMap(buyers);

  let isOwned = false;
  let hasReviewed = false;
  let myReview: OwnReviewSummary | undefined;
  if (req) {
    const user = await optionalAuthenticate(req);
    if (user?.role === "buyer") {
      const [paidOrder, existingReview] = await Promise.all([
        ordersRepository.hasPaidOrder(user.userId, product._id.toHexString()),
        reviewsRepository.findByProductAndBuyer(product._id.toHexString(), user.userId),
      ]);
      isOwned = Boolean(paidOrder);
      hasReviewed = Boolean(existingReview);
      if (existingReview?._id) {
        myReview = {
          id: existingReview._id.toHexString(),
          productId: product._id.toHexString(),
          productTitle: product.title,
          productSlug: product.slug,
          buyerName: user.displayName || "Verified buyer",
          rating: existingReview.rating,
          ...(existingReview.title ? { title: existingReview.title } : {}),
          body: existingReview.body,
          createdAt: new Date(existingReview.createdAt).toISOString(),
          status: existingReview.status,
          ...(existingReview.moderationReason
            ? { moderationReason: existingReview.moderationReason }
            : {}),
        };
      }
    }
  }

  return {
    ...toSummary(product, sellerMap(seller)),
    description: product.description,
    galleryImageUrls: product.galleryImageUrls,
    categoryName: category?.name ?? "Digital products",
    reviews: reviews.map((review) => toReview(review, reviewSenders, reviewedProductMap)),
    isOwned,
    hasReviewed,
    ...(myReview ? { myReview } : {}),
  };
}

export async function listCategories(): Promise<CategorySummary[]> {
  const [categories, filter] = await Promise.all([
    categoriesRepository.findAllActive(),
    publicFilter(),
  ]);
  const counts = await Promise.all(
    categories.map(async (category: CategoryDocument) =>
      category._id ? productsRepository.countPublic({ ...filter, categoryId: category._id }) : 0,
    ),
  );

  return categories.map((category, index) => ({
    id: toIdString(category._id ?? category.slug),
    name: category.name,
    slug: category.slug,
    ...(category.description ? { description: category.description } : {}),
    ...(category.imageUrl ? { imageUrl: category.imageUrl } : {}),
    productCount: counts[index] ?? 0,
  }));
}

export async function listCreators(limit: number): Promise<CreatorSummary[]> {
  const [sellers, filter] = await Promise.all([
    usersRepository.findActiveSellers(),
    publicFilter(),
  ]);
  const chosen = sellers.slice(0, limit);
  const products = await productsRepository
    .findPublic({
      ...filter,
      sellerId: { $in: chosen.flatMap((user) => (user._id ? [user._id] : [])) },
    })
    .toArray();

  return chosen.map((seller) => {
    const own = products.filter(
      (product) => toIdString(product.sellerId) === toIdString(seller._id ?? ""),
    );
    const rating = own.length
      ? own.reduce((sum, product) => sum + product.averageRating, 0) / own.length
      : 0;
    return {
      id: toIdString(seller._id ?? ""),
      name: seller.displayName,
      storeName: seller.sellerProfile?.storeName ?? seller.displayName,
      ...(seller.sellerProfile?.description
        ? { description: seller.sellerProfile.description }
        : {}),
      ...(seller.avatarUrl ? { avatarUrl: seller.avatarUrl } : {}),
      productCount: own.length,
      averageRating: Math.round(rating * 10) / 10,
    };
  });
}

export async function listRecentReviews(limit: number): Promise<ReviewSummary[]> {
  const reviews = await reviewsRepository.findRecentVisible(limit);
  const [buyers, products] = await Promise.all([
    usersRepository.findByIds(reviews.map((review) => review.buyerId)),
    productsRepository.findByIds(reviews.map((review) => review.productId)),
  ]);
  const buyerMap = sellerMap(buyers);
  const productMap = new Map(
    products.flatMap((product) => {
      const id = product._id?.toHexString();
      return id ? [[id, product] as const] : [];
    }),
  );
  return reviews.map((review) => toReview(review, buyerMap, productMap));
}
