import type { Express } from "express";
import { ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "@pixelmart/shared";

describe("public catalog API", () => {
  let mongod: MongoMemoryServer;
  let app: Express;
  let closeMongo: () => Promise<void>;
  let db: Awaited<ReturnType<typeof import("../lib/mongo.js").connectMongo>>;

  const categoryId = new ObjectId();
  const sellerId = new ObjectId();
  const buyerId = new ObjectId();
  const productId = new ObjectId();
  const draftId = new ObjectId();
  const orderId = new ObjectId();

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.NODE_ENV = "test";
    process.env.MONGODB_URI = mongod.getUri();
    process.env.MONGODB_DB = "pixelmart_public_test";
    process.env.BETTER_AUTH_URL = "http://127.0.0.1:4000";
    process.env.APP_URL = "http://localhost:3000";
    process.env.CORS_ORIGIN = "http://localhost:3000";
    process.env.BETTER_AUTH_SECRET = "test-only-secret-at-least-32-characters";

    const mongo = await import("../lib/mongo.js");
    closeMongo = mongo.closeMongo;
    db = await mongo.connectMongo();
    const { createIndexes } = await import("../db/collections.js");
    await createIndexes();
    const { createApp } = await import("../express-app.js");
    app = createApp();

    const now = new Date();
    await db.collection("categories").insertOne({
      _id: categoryId,
      name: "UI Kits",
      slug: "ui-kits",
      description: "Ready-made interfaces",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("users").insertMany([
      {
        _id: sellerId,
        authUserId: "seller-auth-id",
        email: "seller@example.com",
        displayName: "Grace Hopper",
        avatarUrl: "https://images.example.test/grace.jpg",
        role: "seller",
        status: "active",
        sellerProfile: { storeName: "Grace Studio", contactEmail: "seller@example.com" },
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: buyerId,
        authUserId: "buyer-auth-id",
        email: "buyer@example.com",
        displayName: "Ada Buyer",
        role: "buyer",
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
    ]);
    const product = (id: ObjectId, slug: string, status: "approved" | "draft") => ({
      _id: id,
      sellerId,
      categoryId,
      title: slug === "dashboard-kit" ? "Dashboard Kit" : "Hidden Draft",
      slug,
      shortDescription: "A polished dashboard template",
      description: "A very complete dashboard template with many components.",
      price: 2500,
      currency: "USD",
      galleryImageUrls: [],
      tags: ["dashboard", "react"],
      digitalAsset: {
        fileKey: "private/key",
        fileName: "kit.zip",
        mimeType: "application/zip",
        sizeBytes: 10,
      },
      status,
      averageRating: 4.8,
      reviewCount: 1,
      salesCount: 12,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    await db
      .collection("products")
      .insertMany([
        product(productId, "dashboard-kit", "approved"),
        product(draftId, "hidden-draft", "draft"),
      ]);
    await db.collection("orders").insertOne({
      _id: orderId,
      orderNumber: "PM-TEST-1",
      buyerId,
      items: [
        {
          productId,
          sellerId,
          title: "Dashboard Kit",
          price: 2500,
          currency: "USD",
          fileName: "kit.zip",
        },
      ],
      subtotal: 2500,
      total: 2500,
      currency: "USD",
      status: "paid",
      paymentProvider: "stripe",
      purchaseKey: `${buyerId.toHexString()}:${productId.toHexString()}`,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("reviews").insertOne({
      _id: new ObjectId(),
      productId,
      buyerId,
      orderId,
      rating: 5,
      title: "Great kit",
      body: "Saved me a whole week of work.",
      status: "visible",
      createdAt: now,
      updatedAt: now,
    });
  }, 120_000);

  afterAll(async () => {
    await closeMongo();
    await mongod.stop();
  });

  it("lists active categories with real product counts", async () => {
    const response = await request(app).get("/api/categories").expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ slug: "ui-kits", productCount: 1 });
  });

  it("lists only approved products and supports search and filters", async () => {
    const all = await request(app).get("/api/products").expect(200);
    expect(all.body.data.total).toBe(1);
    expect(all.body.data.items[0]).toMatchObject({
      slug: "dashboard-kit",
      price: 2500,
      seller: { storeName: "Grace Studio" },
    });
    expect(all.body.data.items[0].id).not.toBe(draftId.toHexString());

    const searched = await request(app)
      .get("/api/products?q=dashboard&category=ui-kits&minPrice=2000")
      .expect(200);
    expect(searched.body.data.total).toBe(1);

    const tooExpensive = await request(app).get("/api/products?minPrice=3000").expect(200);
    expect(tooExpensive.body.data.total).toBe(0);
    expect(tooExpensive.body.data.items).toEqual([]);

    const invalid = await request(app).get("/api/products?sort=not-a-sort").expect(400);
    expect(invalid.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("limits featured products and ranks trending by paid sales", async () => {
    const original = await db.collection("products").findOne({ _id: productId });
    expect(original).not.toBeNull();
    const extraIds = Array.from({ length: 7 }, () => new ObjectId());
    await db.collection("products").insertMany(
      extraIds.map((id, index) => ({
        ...original!,
        _id: id,
        slug: `featured-limit-${index}`,
        salesCount: index === 0 ? 25 : index === 6 ? 0 : original!.salesCount,
        createdAt: new Date(original!.createdAt.getTime() - (index + 1) * 1000),
      })),
    );
    try {
      const response = await request(app).get("/api/products/highlights").expect(200);
      expect(response.body.data.featured).toHaveLength(6);
      expect(response.body.data.featured[0].slug).toBe("dashboard-kit");
      expect(response.body.data.trending[0].slug).toBe("featured-limit-0");
      expect(
        response.body.data.trending.every(
          (product: { salesCount: number }) => product.salesCount > 0,
        ),
      ).toBe(true);
    } finally {
      await db.collection("products").deleteMany({ _id: { $in: extraIds } });
    }
  });

  it("returns public product detail with seller, category and reviews", async () => {
    const response = await request(app).get("/api/products/dashboard-kit").expect(200);
    expect(response.body.data).toMatchObject({
      slug: "dashboard-kit",
      categoryName: "UI Kits",
      seller: { name: "Grace Hopper" },
      isOwned: false,
    });
    expect(response.body.data.reviews[0]).toMatchObject({
      body: "Saved me a whole week of work.",
      buyerName: "Ada Buyer",
      productTitle: "Dashboard Kit",
    });
  });

  it("hides drafts, unknown products and products of suspended sellers", async () => {
    await request(app).get("/api/products/hidden-draft").expect(404);
    await request(app).get("/api/products/does-not-exist").expect(404);

    await db.collection("users").updateOne({ _id: sellerId }, { $set: { status: "suspended" } });
    const list = await request(app).get("/api/products").expect(200);
    expect(list.body.data.total).toBe(0);
    await request(app).get("/api/products/dashboard-kit").expect(404);

    await db.collection("users").updateOne({ _id: sellerId }, { $set: { status: "active" } });
  });

  it("lists creators and recent reviews", async () => {
    const creators = await request(app).get("/api/creators").expect(200);
    expect(creators.body.data[0]).toMatchObject({
      storeName: "Grace Studio",
      name: "Grace Hopper",
      avatarUrl: "https://images.example.test/grace.jpg",
      productCount: 1,
      averageRating: 4.8,
    });

    const reviews = await request(app).get("/api/reviews").expect(200);
    expect(reviews.body.data[0]).toMatchObject({ productTitle: "Dashboard Kit", rating: 5 });
  });
});
