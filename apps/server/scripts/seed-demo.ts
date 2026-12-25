/**
 * MANUAL, DEVELOPMENT-ONLY sample data for the public UI.
 *
 *   npm run seed:demo
 *
 * It writes only to the six existing application collections, is idempotent
 * (skips when the demo category already exists), and refuses to run in
 * production. Nothing here is used by dashboards or loaded automatically.
 */
import { ObjectId } from "mongodb";
import { buildPurchaseKey, CURRENCY } from "@pixelmart/shared";
import { loadEnv } from "../src/config/env.js";
import { createIndexes, collection } from "../src/db/collections.js";
import type {
  CategoryDocument,
  OrderDocument,
  ProductDocument,
  ReviewDocument,
  UserDocument,
} from "../src/db/documents.js";
import { logger } from "../src/lib/logger.js";
import { closeMongo, connectMongo } from "../src/lib/mongo.js";

const now = () => new Date();

const CATEGORIES = [
  { name: "UI Kits", slug: "ui-kits", description: "Production-ready interface systems" },
  { name: "Developer Tools", slug: "developer-tools", description: "Utilities for faster builds" },
  { name: "Creative Assets", slug: "creative-assets", description: "Media, icons and templates" },
] as const;

const SELLERS = [
  {
    email: "grace@demo.pixelmart.test",
    name: "Grace Hopper",
    storeName: "Grace Studio",
    description: "Clean, practical design systems for modern teams.",
  },
  {
    email: "alan@demo.pixelmart.test",
    name: "Alan Turing",
    storeName: "Turing Labs",
    description: "Small developer tools with big impact.",
  },
  {
    email: "frida@demo.pixelmart.test",
    name: "Frida Coffee",
    storeName: "Northlight Creative",
    description: "Warm, expressive assets for independent makers.",
  },
] as const;

const BUYERS = [
  { email: "ada@demo.pixelmart.test", name: "Ada Lovelace" },
  { email: "linus@demo.pixelmart.test", name: "Linus Demo" },
] as const;

interface SeedProduct {
  slug: string;
  title: string;
  shortDescription: string;
  description: string;
  price: number;
  category: number;
  seller: number;
  tags: string[];
}

const PRODUCTS: SeedProduct[] = [
  {
    slug: "nova-dashboard-kit",
    title: "Nova Dashboard Kit",
    shortDescription: "A responsive analytics dashboard with 40+ components.",
    description:
      "Nova is a complete dashboard starter with charts, tables, forms and dark mode. Built with accessible markup and documented components so your team can ship the admin panel in days, not weeks.",
    price: 4900,
    category: 0,
    seller: 0,
    tags: ["dashboard", "react", "tailwind"],
  },
  {
    slug: "orbit-ui-library",
    title: "Orbit UI Library",
    shortDescription: "A calm, accessible component library for product teams.",
    description:
      "Orbit gives you a consistent design language across web apps: tokens, typography, and more than sixty accessible components with real usage examples.",
    price: 6900,
    category: 0,
    seller: 0,
    tags: ["ui kit", "accessibility", "design system"],
  },
  {
    slug: "ship-cli-toolbox",
    title: "Ship CLI Toolbox",
    shortDescription: "A tiny toolkit for repeatable deploys and clean repos.",
    description:
      "Automate the boring parts of shipping: changelogs, version bumps, environment checks and release notes. Works with any Node.js project.",
    price: 2900,
    category: 1,
    seller: 1,
    tags: ["cli", "devtools", "automation"],
  },
  {
    slug: "query-snippet-pack",
    title: "Query Snippet Pack",
    shortDescription: "Two hundred tested database snippets, organised by task.",
    description:
      "A practical collection of indexing, aggregation and migration snippets with notes on when to use each one and what to avoid.",
    price: 1900,
    category: 1,
    seller: 1,
    tags: ["database", "snippets"],
  },
  {
    slug: "paper-texture-bundle",
    title: "Paper Texture Bundle",
    shortDescription: "Warm paper textures for a tactile, human feel.",
    description:
      "High-resolution, seamless paper textures in light and dark tones, ready for print and web backgrounds.",
    price: 1500,
    category: 2,
    seller: 2,
    tags: ["texture", "background", "print"],
  },
  {
    slug: "studio-icon-set",
    title: "Studio Icon Set",
    shortDescription: "Four hundred crisp icons in a friendly geometric style.",
    description:
      "A coherent icon family with two stroke weights, multiple grid sizes and source files for easy recolouring.",
    price: 2400,
    category: 2,
    seller: 2,
    tags: ["icons", "svg", "design"],
  },
  {
    slug: "launch-email-templates",
    title: "Launch Email Templates",
    shortDescription: "Twelve responsive product launch emails.",
    description:
      "A set of clean, responsive email templates for announcements, onboarding and win-back campaigns, with plain-text fallbacks.",
    price: 1200,
    category: 2,
    seller: 2,
    tags: ["email", "templates", "marketing"],
  },
  {
    slug: "focus-planner",
    title: "Focus Planner",
    shortDescription: "A gentle weekly planner for focused makers.",
    description:
      "A printable and digital weekly planner that keeps goals simple, with guided prompts and a calm layout.",
    price: 900,
    category: 0,
    seller: 0,
    tags: ["planner", "printable", "productivity"],
  },
];

async function main(): Promise<void> {
  const env = loadEnv();
  if (env.NODE_ENV === "production") {
    throw new Error("seed:demo refuses to run with NODE_ENV=production");
  }

  await connectMongo();
  await createIndexes();

  const categoriesCollection = collection("categories");
  if (await categoriesCollection.findOne({ slug: "ui-kits" })) {
    logger.info("Demo data already exists — no changes made");
    return;
  }

  const categoryIds = CATEGORIES.map(() => new ObjectId());
  await categoriesCollection.insertMany(
    CATEGORIES.map((category, index): CategoryDocument => ({
      _id: categoryIds[index],
      name: category.name,
      slug: category.slug,
      description: category.description,
      isActive: true,
      createdAt: now(),
      updatedAt: now(),
    })),
  );

  const sellerIds = SELLERS.map(() => new ObjectId());
  const buyerIds = BUYERS.map(() => new ObjectId());
  await collection("users").insertMany([
    ...SELLERS.map((seller, index): UserDocument => ({
      _id: sellerIds[index],
      authUserId: `demo-seller-${index + 1}`,
      email: seller.email,
      displayName: seller.name,
      role: "seller",
      status: "active",
      sellerProfile: {
        storeName: seller.storeName,
        description: seller.description,
        contactEmail: seller.email,
        approvedAt: now(),
      },
      createdAt: now(),
      updatedAt: now(),
    })),
    ...BUYERS.map((buyer, index): UserDocument => ({
      _id: buyerIds[index],
      authUserId: `demo-buyer-${index + 1}`,
      email: buyer.email,
      displayName: buyer.name,
      role: "buyer",
      status: "active",
      createdAt: now(),
      updatedAt: now(),
    })),
  ]);

  const productIds = PRODUCTS.map(() => new ObjectId());
  await collection("products").insertMany(
    PRODUCTS.map((item, index): ProductDocument => ({
      _id: productIds[index]!,
      sellerId: sellerIds[item.seller]!,
      categoryId: categoryIds[item.category]!,
      title: item.title,
      slug: item.slug,
      shortDescription: item.shortDescription,
      description: item.description,
      price: item.price,
      currency: CURRENCY,
      galleryImageUrls: [],
      tags: item.tags,
      digitalAsset: {
        fileKey: `demo/${item.slug}.zip`,
        fileName: `${item.slug}.zip`,
        mimeType: "application/zip",
        sizeBytes: 1024,
      },
      status: "approved",
      averageRating: 0,
      reviewCount: 0,
      salesCount: 0,
      isActive: true,
      createdAt: new Date(Date.now() - index * 86_400_000),
      updatedAt: now(),
      publishedAt: now(),
    })),
  );

  // A few paid orders and verified reviews make highlights/trending real.
  const purchases = [
    {
      buyer: 0,
      product: 0,
      rating: 5,
      body: "Saved our team a week of setup. Everything is documented.",
    },
    {
      buyer: 1,
      product: 0,
      rating: 4,
      body: "Polished components and thoughtful defaults. Great starter.",
    },
    { buyer: 0, product: 1, rating: 5, body: "The accessibility notes alone are worth the price." },
    {
      buyer: 1,
      product: 2,
      rating: 5,
      body: "Simple CLI that just works. Released three times faster.",
    },
    {
      buyer: 0,
      product: 5,
      rating: 4,
      body: "Consistent icons, easy to recolour, clean source files.",
    },
  ];
  const orders: OrderDocument[] = [];
  const reviews: ReviewDocument[] = [];
  for (const [index, purchase] of purchases.entries()) {
    const buyerId = buyerIds[purchase.buyer]!;
    const product = PRODUCTS[purchase.product]!;
    const productId = productIds[purchase.product]!;
    const orderId = new ObjectId();
    orders.push({
      _id: orderId,
      orderNumber: `PM-DEMO-${index + 1}`,
      buyerId,
      items: [
        {
          productId,
          sellerId: sellerIds[product.seller]!,
          title: product.title,
          price: product.price,
          currency: CURRENCY,
          fileName: `${product.slug}.zip`,
        },
      ],
      subtotal: product.price,
      total: product.price,
      currency: CURRENCY,
      status: "paid",
      paymentProvider: "stripe",
      purchaseKey: buildPurchaseKey(buyerId.toHexString(), productId.toHexString()),
      paidAt: now(),
      createdAt: now(),
      updatedAt: now(),
    });
    reviews.push({
      _id: new ObjectId(),
      productId,
      buyerId,
      orderId,
      rating: purchase.rating,
      body: purchase.body,
      status: "visible",
      createdAt: new Date(Date.now() - index * 3_600_000),
      updatedAt: now(),
    });
  }
  await collection("orders").insertMany(orders);
  await collection("reviews").insertMany(reviews);

  // Derive display metrics from the real demo orders/reviews — no invented numbers.
  for (const productId of productIds) {
    const productReviews = reviews.filter(
      (review) => review.productId.toHexString() === productId.toHexString(),
    );
    const averageRating = productReviews.length
      ? productReviews.reduce((sum, review) => sum + review.rating, 0) / productReviews.length
      : 0;
    await collection("products").updateOne(
      { _id: productId },
      {
        $set: {
          averageRating: Math.round(averageRating * 10) / 10,
          reviewCount: productReviews.length,
          salesCount: orders.filter((order) =>
            order.items.some((item) => item.productId.toHexString() === productId.toHexString()),
          ).length,
        },
      },
    );
  }

  logger.info(
    { categories: CATEGORIES.length, sellers: SELLERS.length, products: PRODUCTS.length },
    "Demo catalog seeded (development only)",
  );
}

main()
  .catch((error: unknown) => {
    logger.fatal({ err: error }, "demo seed failed");
    process.exitCode = 1;
  })
  .finally(() => {
    void closeMongo();
  });
