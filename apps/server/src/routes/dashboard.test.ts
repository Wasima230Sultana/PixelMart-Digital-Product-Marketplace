import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ERROR_CODES,
  type AdminDashboard,
  type BuyerDashboard,
  type SellerDashboard,
} from "@pixelmart/shared";
import {
  createManagementFixture,
  type ManagementFixture,
  type SeededUser,
} from "../test/management-fixture.js";

const DAY = 86_400_000;

describe("role-scoped dashboards backed by MongoDB aggregations", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let admin: SeededUser;
  let buyerA: SeededUser;
  let buyerB: SeededUser;
  let sellerA: SeededUser;
  let sellerB: SeededUser;
  let suspended: SeededUser;
  let buyerAToken: string;
  let buyerBToken: string;
  let sellerAToken: string;
  let sellerBToken: string;
  let adminToken: string;
  let suspendedToken: string;

  let catDesign: ObjectId;
  let catTemplates: ObjectId;
  let pA1: ObjectId;
  let pA2: ObjectId;
  let pADraft: ObjectId;
  let pB1: ObjectId;

  beforeAll(async () => {
    fixture = await createManagementFixture();
    app = fixture.app;
    db = fixture.db;

    admin = await fixture.seedUser({
      authUserId: "dash-admin",
      email: "admin@pixelmart.test",
      role: "admin",
    });
    buyerA = await fixture.seedUser({
      authUserId: "dash-buyer-a",
      email: "a@pixelmart.test",
      role: "buyer",
      displayName: "Alice",
    });
    buyerB = await fixture.seedUser({
      authUserId: "dash-buyer-b",
      email: "b@pixelmart.test",
      role: "buyer",
      displayName: "Bob",
    });
    sellerA = await fixture.seedUser({
      authUserId: "dash-seller-a",
      email: "sa@pixelmart.test",
      role: "seller",
      displayName: "Studio A",
      storeName: "Studio A",
    });
    sellerB = await fixture.seedUser({
      authUserId: "dash-seller-b",
      email: "sb@pixelmart.test",
      role: "seller",
      displayName: "Studio B",
      storeName: "Studio B",
    });
    suspended = await fixture.seedUser({
      authUserId: "dash-suspended",
      email: "blocked@pixelmart.test",
      role: "buyer",
      status: "suspended",
    });

    [buyerAToken, buyerBToken, sellerAToken, sellerBToken, adminToken, suspendedToken] =
      await Promise.all([
        fixture.tokenFor(buyerA.authUserId),
        fixture.tokenFor(buyerB.authUserId),
        fixture.tokenFor(sellerA.authUserId),
        fixture.tokenFor(sellerB.authUserId),
        fixture.tokenFor(admin.authUserId),
        fixture.tokenFor(suspended.authUserId),
      ]);

    const now = Date.now();
    catDesign = new ObjectId();
    catTemplates = new ObjectId();
    await db.collection("categories").insertMany([
      {
        _id: catDesign,
        name: "Design",
        slug: "design",
        isActive: true,
        createdAt: new Date(now - 90 * DAY),
        updatedAt: new Date(now - 90 * DAY),
      },
      {
        _id: catTemplates,
        name: "Templates",
        slug: "templates",
        isActive: true,
        createdAt: new Date(now - 90 * DAY),
        updatedAt: new Date(now - 90 * DAY),
      },
    ]);

    pA1 = new ObjectId();
    pA2 = new ObjectId();
    pADraft = new ObjectId();
    pB1 = new ObjectId();
    const baseProduct = (
      id: ObjectId,
      sellerId: ObjectId,
      categoryId: ObjectId,
      title: string,
      slug: string,
      price: number,
      status: string,
    ) => ({
      _id: id,
      sellerId,
      categoryId,
      title,
      slug,
      shortDescription: title,
      description: title,
      price,
      currency: "USD",
      tags: [],
      galleryImageUrls: [],
      digitalAsset: {
        fileKey: `sellers/${sellerId.toHexString()}/${slug}.zip`,
        fileName: `${slug}.zip`,
        mimeType: "application/zip",
        sizeBytes: 100,
      },
      status,
      averageRating: 0,
      reviewCount: 0,
      salesCount: 0,
      isActive: true,
      createdAt: new Date(now - 10 * DAY),
      updatedAt: new Date(now - 10 * DAY),
    });
    const rated = (
      doc: ReturnType<typeof baseProduct>,
      averageRating: number,
      reviewCount: number,
    ) => ({
      ...doc,
      averageRating,
      reviewCount,
    });
    await db
      .collection("products")
      .insertMany([
        rated(
          baseProduct(pA1, sellerA.id, catDesign, "Palette Kit", "palette-kit", 1000, "approved"),
          4.5,
          2,
        ),
        baseProduct(pA2, sellerA.id, catTemplates, "Icon Set", "icon-set", 2000, "pending_review"),
        baseProduct(pADraft, sellerA.id, catTemplates, "Draft Pack", "draft-pack", 500, "draft"),
        rated(
          baseProduct(
            pB1,
            sellerB.id,
            catTemplates,
            "Landing Template",
            "landing-template",
            3000,
            "approved",
          ),
          3,
          1,
        ),
      ]);

    const item = (productId: ObjectId, sellerId: ObjectId, title: string, price: number) => ({
      productId,
      sellerId,
      title,
      price,
      currency: "USD",
      fileName: "asset.zip",
    });
    const order = (
      number: string,
      buyerId: ObjectId,
      items: ReturnType<typeof item>[],
      status: string,
      daysAgo: number,
      purchaseKey: string | string[],
    ) => ({
      orderNumber: number,
      buyerId,
      items,
      subtotal: items.reduce((sum, i) => sum + i.price, 0),
      total: items.reduce((sum, i) => sum + i.price, 0),
      currency: "USD",
      status,
      paymentProvider: "stripe" as const,
      purchaseKey,
      createdAt: new Date(now - daysAgo * DAY),
      updatedAt: new Date(now - daysAgo * DAY),
    });
    await db
      .collection("orders")
      .insertMany([
        order(
          "PM-1001",
          buyerA.id,
          [
            item(pA1, sellerA.id, "Palette Kit", 1000),
            item(pB1, sellerB.id, "Landing Template", 3000),
          ],
          "paid",
          2,
          [`${buyerA.id}:${pA1}`, `${buyerA.id}:${pB1}`],
        ),
        order(
          "PM-1002",
          buyerB.id,
          [item(pA1, sellerA.id, "Palette Kit", 1000)],
          "paid",
          3,
          `${buyerB.id}:${pA1}`,
        ),
        order(
          "PM-1003",
          buyerB.id,
          [item(pB1, sellerB.id, "Landing Template", 3000)],
          "pending_payment",
          4,
          `${buyerB.id}:${pB1}`,
        ),
        order(
          "PM-1004",
          buyerA.id,
          [item(pA1, sellerA.id, "Palette Kit", 1000)],
          "failed",
          5,
          `${buyerA.id}:${pA1}`,
        ),
        order(
          "PM-1005",
          buyerB.id,
          [item(pB1, sellerB.id, "Landing Template", 3000)],
          "paid",
          60,
          `${buyerB.id}:${pB1}`,
        ),
      ]);

    await db.collection("reviews").insertMany([
      {
        productId: pA1,
        buyerId: buyerA.id,
        orderId: new ObjectId(),
        rating: 5,
        body: "Great palette",
        status: "visible",
        createdAt: new Date(now - 1 * DAY),
        updatedAt: new Date(now - 1 * DAY),
      },
      {
        productId: pA1,
        buyerId: buyerB.id,
        orderId: new ObjectId(),
        rating: 4,
        body: "Useful",
        status: "visible",
        createdAt: new Date(now - 2 * DAY),
        updatedAt: new Date(now - 2 * DAY),
      },
      {
        productId: pB1,
        buyerId: buyerA.id,
        orderId: new ObjectId(),
        rating: 3,
        body: "Needs work",
        status: "hidden",
        createdAt: new Date(now - 2 * DAY),
        updatedAt: new Date(now - 2 * DAY),
      },
    ]);

    await db.collection("sellerApplications").insertOne({
      userId: buyerB.id,
      storeName: "Bob Studio",
      description: "Templates",
      contactEmail: buyerB.email,
      status: "pending",
      submittedAt: new Date(now - 1 * DAY),
      createdAt: new Date(now - 1 * DAY),
      updatedAt: new Date(now - 1 * DAY),
    });
  }, 30_000);

  afterAll(async () => {
    await fixture.close();
  });

  const get = (path: string, token?: string) => {
    const req = request(app).get(path);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  describe("authentication and role restrictions", () => {
    it("requires authentication on every dashboard endpoint", async () => {
      for (const path of [
        "/api/dashboard/overview",
        "/api/dashboard/orders",
        "/api/dashboard/products",
        "/api/dashboard/reviews",
        "/api/dashboard/users",
      ]) {
        const res = await get(path);
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      }
    });

    it("blocks suspended accounts", async () => {
      const res = await get("/api/dashboard/overview", suspendedToken);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe(ERROR_CODES.ACCOUNT_BLOCKED);
    });

    it("denies buyer access to seller/admin endpoints and admin users to buyer/seller tables", async () => {
      expect((await get("/api/dashboard/products", buyerAToken)).status).toBe(403);
      expect((await get("/api/dashboard/users", buyerAToken)).status).toBe(403);
      expect((await get("/api/dashboard/users", sellerAToken)).status).toBe(403);
    });

    it("rejects client-supplied roles, user ids and invalid filters", async () => {
      const attempts = [
        "/api/dashboard/orders?buyerId=" + buyerB.id,
        "/api/dashboard/orders?sellerId=" + sellerB.id,
        "/api/dashboard/orders?role=admin",
        "/api/dashboard/users?userId=" + buyerB.id,
        "/api/dashboard/overview?range=100y",
        "/api/dashboard/orders?status=unknown",
        "/api/dashboard/reviews?rating=9",
      ];
      for (const path of attempts) {
        const res = await get(path, adminToken);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      }
    });
  });

  describe("admin overview and tables", () => {
    it("computes real platform revenue, commission, growth and pending counts", async () => {
      const res = await get("/api/dashboard/overview?range=30d", adminToken);
      expect(res.status).toBe(200);
      const data = res.body.data as AdminDashboard;
      expect(data.role).toBe("admin");
      expect(data.range).toBe("30d");
      expect(data.stats.find((s) => s.label === "Verified gross revenue")?.value).toBe(5000);
      expect(data.stats.find((s) => s.label === "Commission earned")?.value).toBe(500);
      expect(data.stats.find((s) => s.label === "Seller earnings")?.value).toBe(4500);
      expect(data.stats.find((s) => s.label === "Total orders")?.value).toBe(5);
      expect(data.stats.find((s) => s.label === "Total users")?.value).toBe(6);
      expect(data.stats.find((s) => s.label === "Total sellers")?.value).toBe(2);
      expect(data.stats.find((s) => s.label === "Total buyers")?.value).toBe(3);
      expect(data.stats.find((s) => s.label === "Total products")?.value).toBe(4);
      expect(data.stats.find((s) => s.label === "Pending approvals")?.value).toBe(2);
      expect(data.pendingCounts).toEqual({ applications: 1, products: 1 });
      expect(data.charts.orderStatus).toEqual(
        expect.arrayContaining([
          { status: "paid", count: 2 },
          { status: "pending_payment", count: 1 },
          { status: "failed", count: 1 },
        ]),
      );
      expect(data.charts.categoryRevenue).toEqual([
        { name: "Templates", revenue: 3000, units: 1 },
        { name: "Design", revenue: 2000, units: 2 },
      ]);
      expect(data.productCategoryDistribution).toEqual([
        { name: "Templates", products: 3 },
        { name: "Design", products: 1 },
      ]);
      // Distribution is computed from visible reviews only.
      expect(data.charts.ratingDistribution).toEqual([
        { rating: 1, count: 0 },
        { rating: 2, count: 0 },
        { rating: 3, count: 0 },
        { rating: 4, count: 1 },
        { rating: 5, count: 1 },
      ]);
      expect(data.charts.userSeries).toBeDefined();
      expect(data.topProducts.map((p) => p.title)).toEqual(["Landing Template", "Palette Kit"]);
      expect(data.recentOrders).toHaveLength(4);
      expect(data.recentReviews).toHaveLength(3);
    });

    it("recomputes totals from aggregated data for a wider range", async () => {
      const res = await get("/api/dashboard/overview?range=90d", adminToken);
      const data = res.body.data as AdminDashboard;
      expect(data.stats.find((s) => s.label === "Verified gross revenue")?.value).toBe(8000);
      expect(data.stats.find((s) => s.label === "Commission earned")?.value).toBe(800);
      expect(data.stats.find((s) => s.label === "Total orders")?.value).toBe(5);
    });

    it("paginates and filters orders, products, reviews and users", async () => {
      const paidOrders = await get("/api/dashboard/orders?status=paid", adminToken);
      expect(paidOrders.body.data.total).toBe(3);
      expect(paidOrders.body.data.items.every((o: { status: string }) => o.status === "paid")).toBe(
        true,
      );
      expect(paidOrders.body.data.items[0]).toMatchObject({
        orderNumber: "PM-1001",
        grossAmount: 4000,
        commission: 400,
        netAmount: 3600,
      });

      const searchOrders = await get("/api/dashboard/orders?q=PM-1002", adminToken);
      expect(searchOrders.body.data.total).toBe(1);
      expect(searchOrders.body.data.items[0].buyerName).toBe("Bob");

      const pagedOrders = await get("/api/dashboard/orders?page=2&limit=1", adminToken);
      expect(pagedOrders.body.data).toMatchObject({ total: 5, page: 2, limit: 1, totalPages: 5 });
      expect(pagedOrders.body.data.items).toHaveLength(1);

      const rangeOrders = await get("/api/dashboard/orders?range=30d", adminToken);
      expect(rangeOrders.body.data.total).toBe(4);

      const products = await get("/api/dashboard/products?status=approved", adminToken);
      expect(products.body.data.total).toBe(2);
      expect(
        products.body.data.items
          .map((p: { revenue: number }) => p.revenue)
          .sort((a: number, b: number) => a - b),
      ).toEqual([2000, 6000]);
      expect(products.body.data.items[0].sellerName).toBeTruthy();

      const ratedProducts = await get(
        "/api/dashboard/products?status=approved&rating=4",
        adminToken,
      );
      expect(ratedProducts.body.data.total).toBe(1);
      expect(ratedProducts.body.data.items[0].title).toBe("Palette Kit");

      const hiddenReviews = await get("/api/dashboard/reviews?status=hidden", adminToken);
      expect(hiddenReviews.body.data.total).toBe(1);
      expect(hiddenReviews.body.data.items[0].productTitle).toBe("Landing Template");

      const buyers = await get("/api/dashboard/users?role=buyer&status=active", adminToken);
      expect(buyers.body.data.total).toBe(2);
      expect(buyers.body.data.items.map((u: { email: string }) => u.email).sort()).toEqual([
        "a@pixelmart.test",
        "b@pixelmart.test",
      ]);
    });
  });

  describe("seller overview and ownership", () => {
    it("computes seller-only gross sales, commission, net earnings and product status", async () => {
      const res = await get("/api/dashboard/overview?range=30d", sellerAToken);
      expect(res.status).toBe(200);
      const data = res.body.data as SellerDashboard;
      expect(data.role).toBe("seller");
      expect(data.stats.find((s) => s.label === "Gross sales")?.value).toBe(2000);
      expect(data.stats.find((s) => s.label === "Platform commission")?.value).toBe(200);
      expect(data.stats.find((s) => s.label === "Net earnings")?.value).toBe(1800);
      expect(data.stats.find((s) => s.label === "Orders")?.value).toBe(3);
      expect(data.stats.find((s) => s.label === "Average product rating")?.value).toBe(4.5);
      expect(data.productStatus).toEqual(
        expect.arrayContaining([
          { status: "approved", count: 1 },
          { status: "pending_review", count: 1 },
          { status: "draft", count: 1 },
        ]),
      );
      expect(data.charts.categoryRevenue).toEqual([{ name: "Design", revenue: 2000, units: 2 }]);
      expect(data.topProducts.map((p) => p.title)).toEqual(["Palette Kit"]);
      expect(data.recentReviews.every((r) => r.productTitle === "Palette Kit")).toBe(true);
    });

    it("scopes products, orders and reviews to the authenticated seller", async () => {
      const products = await get("/api/dashboard/products", sellerAToken);
      expect(products.body.data.total).toBe(3);
      expect(
        products.body.data.items.every((p: { title: string }) => p.title !== "Landing Template"),
      ).toBe(true);

      const sellerBProducts = await get("/api/dashboard/products", sellerBToken);
      expect(sellerBProducts.body.data.total).toBe(1);
      expect(sellerBProducts.body.data.items[0].title).toBe("Landing Template");

      const orders = await get("/api/dashboard/orders", sellerAToken);
      expect(orders.body.data.total).toBe(3);
      for (const row of orders.body.data.items) {
        expect(row.grossAmount).toBe(1000);
        expect(row.commission).toBe(100);
        expect(row.netAmount).toBe(900);
        expect(row.itemCount).toBe(1);
      }

      const reviews = await get("/api/dashboard/reviews", sellerAToken);
      expect(reviews.body.data.total).toBe(2);
      expect(
        reviews.body.data.items.every(
          (r: { productTitle: string }) => r.productTitle === "Palette Kit",
        ),
      ).toBe(true);

      const sellerBReviews = await get("/api/dashboard/reviews", sellerBToken);
      expect(sellerBReviews.body.data.total).toBe(1);
      expect(sellerBReviews.body.data.items[0].status).toBe("hidden");
    });

    it("ranks seller best sellers by paid units instead of gross revenue", async () => {
      const bestSellerId = new ObjectId();
      const existingProduct = await db.collection("products").findOne({ _id: pADraft });
      if (!existingProduct) throw new Error("Expected seeded seller product");

      await db.collection("products").insertOne({
        ...existingProduct,
        _id: bestSellerId,
        title: "Units-first product",
        slug: "units-first-product",
        price: 200,
        status: "approved",
      });

      for (let index = 0; index < 3; index += 1) {
        const buyerId = new ObjectId();
        const now = new Date();
        await db.collection("orders").insertOne({
          orderNumber: `PM-UNIT-${index}`,
          buyerId,
          items: [
            {
              productId: bestSellerId,
              sellerId: sellerA.id,
              title: "Units-first product",
              price: 200,
              currency: "USD",
              fileName: "asset.zip",
            },
          ],
          subtotal: 200,
          total: 200,
          currency: "USD",
          status: "paid",
          paymentProvider: "stripe",
          purchaseKey: `${buyerId}:${bestSellerId}`,
          createdAt: now,
          updatedAt: now,
        });
      }

      const res = await get("/api/dashboard/overview?range=30d", sellerAToken);
      expect(res.status).toBe(200);
      const data = res.body.data as SellerDashboard;
      expect(data.topProducts[0]).toMatchObject({
        title: "Units-first product",
        units: 3,
        revenue: 600,
      });
    });
  });

  describe("buyer overview and ownership", () => {
    it("computes real purchases, spending, owned products and reviews", async () => {
      const res = await get("/api/dashboard/overview?range=30d", buyerAToken);
      expect(res.status).toBe(200);
      const data = res.body.data as BuyerDashboard;
      expect(data.role).toBe("buyer");
      expect(data.stats.find((s) => s.label === "Orders placed")?.value).toBe(2);
      expect(data.stats.find((s) => s.label === "Total spent")?.value).toBe(4000);
      expect(data.stats.find((s) => s.label === "Owned products")?.value).toBe(2);
      expect(data.stats.find((s) => s.label === "Reviews written")?.value).toBe(2);
      expect(data.topProducts.map((p) => p.title)).toEqual(["Landing Template", "Palette Kit"]);
      expect(data.charts.categoryRevenue).toEqual([
        { name: "Templates", revenue: 3000, units: 1 },
        { name: "Design", revenue: 1000, units: 1 },
      ]);
      expect(data.charts.orderStatus).toEqual(
        expect.arrayContaining([
          { status: "paid", count: 1 },
          { status: "failed", count: 1 },
        ]),
      );
    });

    it("shows only the buyer's own orders and reviews without commission fields", async () => {
      const ordersA = await get("/api/dashboard/orders", buyerAToken);
      expect(ordersA.body.data.total).toBe(2);
      expect(
        ordersA.body.data.items.map((o: { orderNumber: string }) => o.orderNumber).sort(),
      ).toEqual(["PM-1001", "PM-1004"]);
      expect(ordersA.body.data.items[0].commission).toBeUndefined();
      expect(
        ordersA.body.data.items.find(
          (order: { orderNumber: string }) => order.orderNumber === "PM-1001",
        ).products,
      ).toEqual(expect.arrayContaining(["Palette Kit", "Landing Template"]));

      const ordersB = await get("/api/dashboard/orders", buyerBToken);
      expect(ordersB.body.data.total).toBe(3);
      expect(
        ordersB.body.data.items.every((o: { orderNumber: string }) => o.orderNumber !== "PM-1001"),
      ).toBe(true);

      const reviewsA = await get("/api/dashboard/reviews", buyerAToken);
      expect(reviewsA.body.data.total).toBe(2);
      expect(
        reviewsA.body.data.items.every((r: { buyerName: string }) => r.buyerName === "Alice"),
      ).toBe(true);
      expect(reviewsA.body.data.items[0]).toMatchObject({
        productId: pA1.toHexString(),
        productSlug: "palette-kit",
      });
    });
  });
});
