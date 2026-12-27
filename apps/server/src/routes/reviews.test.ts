import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createManagementFixture,
  type ManagementFixture,
  type SeededUser,
} from "../test/management-fixture.js";

describe("verified buyer product reviews", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let seller: SeededUser;
  let buyer: SeededUser;
  let anotherBuyer: SeededUser;
  let admin: SeededUser;
  let sellerToken: string;
  let buyerToken: string;
  let anotherBuyerToken: string;
  let adminToken: string;
  const productId = new ObjectId();
  const categoryId = new ObjectId();
  const orderId = new ObjectId();
  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    fixture = await createManagementFixture();
    app = fixture.app;
    db = fixture.db;
    seller = await fixture.seedUser({
      authUserId: "reviews-seller",
      email: "reviews-seller@pixelmart.test",
      role: "seller",
      storeName: "Reviews Studio",
    });
    buyer = await fixture.seedUser({
      authUserId: "reviews-buyer",
      email: "reviews-buyer@pixelmart.test",
      role: "buyer",
      displayName: "Verified Buyer",
    });
    anotherBuyer = await fixture.seedUser({
      authUserId: "reviews-another-buyer",
      email: "reviews-another-buyer@pixelmart.test",
      role: "buyer",
    });
    admin = await fixture.seedUser({
      authUserId: "reviews-admin",
      email: "reviews-admin@pixelmart.test",
      role: "admin",
    });
    [sellerToken, buyerToken, anotherBuyerToken, adminToken] = await Promise.all([
      fixture.tokenFor(seller.authUserId),
      fixture.tokenFor(buyer.authUserId),
      fixture.tokenFor(anotherBuyer.authUserId),
      fixture.tokenFor(admin.authUserId),
    ]);

    const now = new Date();
    await db.collection("categories").insertOne({
      _id: categoryId,
      name: "Templates",
      slug: "review-templates",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("products").insertOne({
      _id: productId,
      sellerId: seller.id,
      categoryId,
      title: "Reviewable Kit",
      slug: "reviewable-kit",
      shortDescription: "A kit for review route tests.",
      description: "A complete kit with enough detail for product reviews.",
      price: 1200,
      currency: "USD",
      galleryImageUrls: [],
      tags: ["test"],
      digitalAsset: {
        fileKey: "private/reviewable-kit.zip",
        fileName: "reviewable-kit.zip",
        mimeType: "application/zip",
        sizeBytes: 10,
      },
      status: "approved",
      averageRating: 0,
      reviewCount: 0,
      salesCount: 1,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("orders").insertOne({
      _id: orderId,
      orderNumber: "PM-REVIEWS-1",
      buyerId: buyer.id,
      items: [
        {
          productId,
          sellerId: seller.id,
          title: "Reviewable Kit",
          price: 1200,
          currency: "USD",
          fileName: "reviewable-kit.zip",
        },
      ],
      subtotal: 1200,
      total: 1200,
      currency: "USD",
      status: "paid",
      paymentProvider: "stripe",
      purchaseKey: `${buyer.id.toHexString()}:${productId.toHexString()}`,
      createdAt: now,
      updatedAt: now,
    });
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  it("blocks an account from reviewing a product it owns", async () => {
    await db.collection("users").updateOne({ _id: seller.id }, { $set: { role: "buyer" } });
    try {
      const response = await request(app)
        .post("/api/reviews")
        .set(auth(sellerToken))
        .send({
          productId: productId.toHexString(),
          rating: 5,
          body: "A seller must not review their own product.",
        })
        .expect(403);
      expect(response.body.error.message).toMatch(/own products/i);
    } finally {
      await db.collection("users").updateOne({ _id: seller.id }, { $set: { role: "seller" } });
    }
  });

  it("requires a paid purchase and buyer role, then creates a single verified review", async () => {
    const input = {
      productId: productId.toHexString(),
      rating: 5,
      title: "Excellent",
      body: "This kit is useful and well documented.",
    };

    await request(app).post("/api/reviews").send(input).expect(401);
    await request(app).post("/api/reviews").set(auth(sellerToken)).send(input).expect(403);

    const forgedReview = await db.collection("reviews").insertOne({
      _id: new ObjectId(),
      productId,
      buyerId: anotherBuyer.id,
      orderId,
      rating: 1,
      body: "This review is not linked to this buyer's purchase.",
      status: "visible",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const unaffiliated = await request(app)
      .post("/api/reviews")
      .set(auth(anotherBuyerToken))
      .send(input)
      .expect(403);
    expect(unaffiliated.body.error.message).toMatch(/paid order/i);

    const created = await request(app)
      .post("/api/reviews")
      .set(auth(buyerToken))
      .send(input)
      .expect(201);
    expect(created.body.data).toMatchObject({
      productId: productId.toHexString(),
      buyerName: "Verified Buyer",
      rating: 5,
      status: "visible",
    });

    await request(app).post("/api/reviews").set(auth(buyerToken)).send(input).expect(409);

    const product = await request(app)
      .get("/api/products/reviewable-kit")
      .set(auth(buyerToken))
      .expect(200);
    expect(product.body.data.reviews.map((review: { id: string }) => review.id)).toEqual([
      created.body.data.id,
    ]);
    expect(product.body.data.myReview).toMatchObject({
      id: created.body.data.id,
      status: "visible",
    });
    expect(product.body.data.reviews).not.toContainEqual(
      expect.objectContaining({ id: forgedReview.insertedId.toHexString() }),
    );
    const recent = await request(app).get("/api/reviews").expect(200);
    expect(recent.body.data.map((review: { id: string }) => review.id)).toEqual([
      created.body.data.id,
    ]);
  });

  it("allows only the review owner to edit or delete and keeps product ratings in sync", async () => {
    const review = await db.collection("reviews").findOne({
      productId,
      buyerId: buyer.id,
    });
    expect(review?._id).toBeDefined();
    const reviewId = review!._id!.toHexString();

    await request(app)
      .patch(`/api/reviews/${reviewId}`)
      .set(auth(anotherBuyerToken))
      .send({ rating: 2, body: "Trying to edit someone else's verified review." })
      .expect(404);

    const updated = await request(app)
      .patch(`/api/reviews/${reviewId}`)
      .set(auth(buyerToken))
      .send({ rating: 3, title: "Updated", body: "The updated review remains verified." })
      .expect(200);
    expect(updated.body.data).toMatchObject({ id: reviewId, rating: 3, title: "Updated" });

    await Promise.all([
      request(app)
        .patch(`/api/reviews/${reviewId}`)
        .set(auth(buyerToken))
        .send({ rating: 2, body: "First concurrent rating change." })
        .expect(200),
      request(app)
        .patch(`/api/reviews/${reviewId}`)
        .set(auth(buyerToken))
        .send({ rating: 4, body: "Second concurrent rating change." })
        .expect(200),
    ]);

    const latestReview = await db.collection("reviews").findOne({
      _id: new ObjectId(reviewId),
    });
    expect(latestReview).not.toBeNull();
    let product = await db.collection("products").findOne({ _id: productId });
    expect(product).toMatchObject({ averageRating: latestReview!.rating, reviewCount: 1 });

    await request(app)
      .post(`/api/admin/reviews/${reviewId}/remove`)
      .set(auth(adminToken))
      .send({})
      .expect(400);
    await request(app)
      .post(`/api/admin/reviews/${reviewId}/remove`)
      .set(auth(sellerToken))
      .send({ reason: "Violates review policy" })
      .expect(403);

    const removalReason = "Review violates the product review policy.";
    await request(app)
      .post(`/api/admin/reviews/${reviewId}/remove`)
      .set(auth(adminToken))
      .send({ reason: removalReason })
      .expect(200);

    const hiddenReview = await db.collection("reviews").findOne({ _id: new ObjectId(reviewId) });
    expect(hiddenReview).toMatchObject({
      status: "hidden",
      moderationReason: removalReason,
    });
    product = await db.collection("products").findOne({ _id: productId });
    expect(product).toMatchObject({ averageRating: 0, reviewCount: 0 });

    const buyerProduct = await request(app)
      .get("/api/products/reviewable-kit")
      .set(auth(buyerToken))
      .expect(200);
    expect(buyerProduct.body.data.myReview).toMatchObject({
      status: "hidden",
      moderationReason: removalReason,
    });
    expect(buyerProduct.body.data.reviews).toHaveLength(0);

    const hiddenDashboardReview = await request(app)
      .get("/api/dashboard/reviews?status=hidden")
      .set(auth(adminToken))
      .expect(200);
    expect(hiddenDashboardReview.body.data.items).toContainEqual(
      expect.objectContaining({ id: reviewId, moderationReason: removalReason }),
    );
    await request(app)
      .get("/api/reviews")
      .expect(200)
      .expect(({ body }) => {
        expect(body.data).toHaveLength(0);
      });
    await request(app)
      .post(`/api/admin/reviews/${reviewId}/remove`)
      .set(auth(adminToken))
      .send({ reason: removalReason })
      .expect(409);

    await request(app).delete(`/api/reviews/${reviewId}`).set(auth(anotherBuyerToken)).expect(404);
    await request(app).delete(`/api/reviews/${reviewId}`).set(auth(buyerToken)).expect(200);

    product = await db.collection("products").findOne({ _id: productId });
    expect(product).toMatchObject({ averageRating: 0, reviewCount: 0 });
    await request(app)
      .get("/api/products/reviewable-kit")
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.reviews).toHaveLength(0);
      });
  });
});
