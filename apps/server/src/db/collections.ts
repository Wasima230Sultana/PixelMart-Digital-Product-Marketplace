import type { Collection } from "mongodb";
import { getDb } from "../lib/mongo.js";
import type {
  CategoryDocument,
  OrderDocument,
  ProductDocument,
  ReviewDocument,
  SellerApplicationDocument,
  UserDocument,
} from "./documents.js";

/** Exactly six application collections. Better Auth owns its own. */
export const APPLICATION_COLLECTIONS = [
  "users",
  "products",
  "categories",
  "sellerApplications",
  "orders",
  "reviews",
] as const;

export type ApplicationCollectionName = (typeof APPLICATION_COLLECTIONS)[number];

interface Collections {
  users: Collection<UserDocument>;
  products: Collection<ProductDocument>;
  categories: Collection<CategoryDocument>;
  sellerApplications: Collection<SellerApplicationDocument>;
  orders: Collection<OrderDocument>;
  reviews: Collection<ReviewDocument>;
}

export function collection<K extends keyof Collections>(name: K): Collections[K] {
  return getDb().collection(name) as unknown as Collections[K];
}

/** Idempotent index creation; called once on server startup. */
export async function createIndexes(): Promise<void> {
  const users = collection("users");
  await users.createIndex({ authUserId: 1 }, { unique: true });
  await users.createIndex({ email: 1 }, { unique: true });
  await users.createIndex({ role: 1, status: 1 });

  const categories = collection("categories");
  await categories.createIndex({ slug: 1 }, { unique: true });
  await categories.createIndex({ parentId: 1, isActive: 1 });

  const products = collection("products");
  await products.createIndex(
    { title: "text", description: "text", tags: "text" },
    { name: "product_text_search" },
  );
  await products.createIndex({ slug: 1 }, { unique: true });
  await products.createIndex({ status: 1, isActive: 1, categoryId: 1 });
  await products.createIndex({ sellerId: 1 });
  await products.createIndex({ price: 1 });
  await products.createIndex({ salesCount: -1 });
  await products.createIndex({ averageRating: -1 });

  // Compound indexes for the public filter + sort combinations in
  // `listProducts`. Names keep repeated startup idempotent.
  await products.createIndex(
    { status: 1, isActive: 1, categoryId: 1, price: 1 },
    { name: "public_category_price" },
  );
  await products.createIndex(
    { status: 1, isActive: 1, "digitalAsset.mimeType": 1, averageRating: -1 },
    { name: "public_filetype_rating" },
  );
  await products.createIndex(
    { status: 1, isActive: 1, averageRating: -1, reviewCount: -1 },
    { name: "public_rating" },
  );
  await products.createIndex(
    { status: 1, isActive: 1, salesCount: -1, createdAt: -1 },
    { name: "public_bestseller" },
  );
  await products.createIndex(
    { status: 1, isActive: 1, price: 1, createdAt: -1 },
    { name: "public_price" },
  );
  await products.createIndex({ status: 1, isActive: 1, createdAt: -1 }, { name: "public_newest" });

  const applications = collection("sellerApplications");
  await applications.createIndex({ userId: 1 }, { unique: true });
  await applications.createIndex({ status: 1, submittedAt: -1 });

  const orders = collection("orders");
  await orders.createIndex({ orderNumber: 1 }, { unique: true });
  await orders.createIndex({ paymentIntentId: 1 }, { unique: true, sparse: true });
  await orders.createIndex({ checkoutSessionId: 1 }, { unique: true, sparse: true });
  await orders.createIndex({
    buyerId: 1,
    status: 1,
    "items.productId": 1,
  });
  await orders.createIndex({ createdAt: -1 });
  // At most one paid purchase of a product per buyer, even under concurrency.
  await orders.createIndex(
    { purchaseKey: 1 },
    {
      unique: true,
      name: "uniq_paid_purchase_per_buyer",
      partialFilterExpression: { status: "paid" },
    },
  );

  const reviews = collection("reviews");
  await reviews.createIndex({ productId: 1, buyerId: 1 }, { unique: true });
  await reviews.createIndex({ productId: 1, status: 1 });
}
