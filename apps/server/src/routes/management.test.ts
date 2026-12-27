import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "@pixelmart/shared";
import {
  createManagementFixture,
  type ManagementFixture,
  type SeededUser,
} from "../test/management-fixture.js";

describe("categories, applications, seller products, uploads and moderation", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let admin: SeededUser;
  let sellerA: SeededUser;
  let sellerB: SeededUser;
  let buyer: SeededUser;
  let applicant: SeededUser;
  let roleTarget: SeededUser;
  let categoryId: string;
  let adminToken: string;
  let sellerAToken: string;
  let sellerBToken: string;
  let buyerToken: string;
  let applicantToken: string;

  const auth = (token: string): Record<string, string> => ({
    Authorization: `Bearer ${token}`,
  });

  const assetKey = (sellerId: string, name = "kit.zip"): string => `sellers/${sellerId}/${name}`;

  const productBody = (
    category: string,
    fileKey: string,
    overrides: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    categoryId: category,
    title: "Dashboard Kit",
    shortDescription: "A polished dashboard template for modern teams.",
    description: "A complete dashboard template with many reusable UI components.",
    price: 2500,
    tags: ["dashboard"],
    galleryImageUrls: [],
    digitalAsset: {
      fileKey,
      fileName: "kit.zip",
      mimeType: "application/zip",
      sizeBytes: 1024,
    },
    ...overrides,
  });

  async function createSubmittedProduct(overrides: Record<string, unknown> = {}) {
    const created = await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(productBody(categoryId, assetKey(sellerA.id.toHexString()), overrides))
      .expect(201);
    const id = created.body.data.id as string;
    await request(app)
      .post(`/api/seller/products/${id}/submit`)
      .set(auth(sellerAToken))
      .expect(200);
    return { id, slug: created.body.data.slug as string };
  }

  beforeAll(async () => {
    fixture = await createManagementFixture();
    app = fixture.app;
    db = fixture.db;

    admin = await fixture.seedUser({
      authUserId: "mgmt-admin",
      email: "admin@pixelmart.test",
      role: "admin",
      displayName: "Platform Admin",
    });
    sellerA = await fixture.seedUser({
      authUserId: "mgmt-seller-a",
      email: "seller-a@pixelmart.test",
      role: "seller",
      displayName: "Seller One",
      storeName: "Studio One",
    });
    sellerB = await fixture.seedUser({
      authUserId: "mgmt-seller-b",
      email: "seller-b@pixelmart.test",
      role: "seller",
      displayName: "Seller Two",
      storeName: "Studio Two",
    });
    buyer = await fixture.seedUser({
      authUserId: "mgmt-buyer",
      email: "buyer@pixelmart.test",
      role: "buyer",
      displayName: "Buyer One",
    });
    applicant = await fixture.seedUser({
      authUserId: "mgmt-applicant",
      email: "applicant@pixelmart.test",
      role: "buyer",
      displayName: "New Applicant",
    });
    roleTarget = await fixture.seedUser({
      authUserId: "mgmt-role-target",
      email: "role-target@pixelmart.test",
      role: "buyer",
      displayName: "Role Target",
    });

    [adminToken, sellerAToken, sellerBToken, buyerToken, applicantToken] = await Promise.all([
      fixture.tokenFor(admin.authUserId),
      fixture.tokenFor(sellerA.authUserId),
      fixture.tokenFor(sellerB.authUserId),
      fixture.tokenFor(buyer.authUserId),
      fixture.tokenFor(applicant.authUserId),
    ]);

    const now = new Date();
    const category = new ObjectId();
    categoryId = category.toHexString();
    await db.collection("categories").insertOne({
      _id: category,
      name: "UI Kits",
      slug: "ui-kits",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  it("denies every role-crossing access before touching a service", async () => {
    expect(
      (await request(app).get("/api/me").set(auth(buyerToken)).expect(200)).body.data.role,
    ).toBe("buyer");

    await request(app)
      .post("/api/seller/products")
      .set(auth(buyerToken))
      .send(productBody(categoryId, assetKey(sellerA.id.toHexString())))
      .expect(403);
    await request(app).get("/api/seller/products").set(auth(adminToken)).expect(403);
    await request(app)
      .post("/api/seller-applications")
      .set(auth(sellerAToken))
      .send({ storeName: "X", description: "y".repeat(30), contactEmail: "x@y.com" })
      .expect(403);
    await request(app).get("/api/admin/products").set(auth(buyerToken)).expect(403);
    await request(app).get("/api/admin/applications").set(auth(sellerAToken)).expect(403);
    await request(app).get("/api/admin/categories").set(auth(buyerToken)).expect(403);

    const unauthenticated = await request(app).get("/api/seller/products").expect(401);
    expect(unauthenticated.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
  });

  it("lets admins change user roles but protects the only active admin", async () => {
    const targetId = roleTarget.id.toHexString();
    await request(app)
      .patch(`/api/admin/users/${targetId}/role`)
      .set(auth(adminToken))
      .send({ role: "owner" })
      .expect(400);
    await request(app)
      .patch(`/api/admin/users/${targetId}/role`)
      .set(auth(sellerAToken))
      .send({ role: "seller" })
      .expect(403);
    await request(app)
      .patch(`/api/admin/users/${admin.id.toHexString()}/role`)
      .set(auth(adminToken))
      .send({ role: "seller" })
      .expect(409);
    expect((await db.collection("users").findOne({ _id: admin.id }))?.role).toBe("admin");

    const promoted = await request(app)
      .patch(`/api/admin/users/${targetId}/role`)
      .set(auth(adminToken))
      .send({ role: "seller" })
      .expect(200);
    expect(promoted.body.data).toMatchObject({ id: targetId, role: "seller" });
    await request(app)
      .patch(`/api/admin/users/${targetId}/role`)
      .set(auth(adminToken))
      .send({ role: "buyer" })
      .expect(200);
    await request(app)
      .patch(`/api/admin/users/${targetId}/role`)
      .set(auth(adminToken))
      .send({ role: "admin" })
      .expect(200);
    await request(app)
      .patch(`/api/admin/users/${targetId}/role`)
      .set(auth(adminToken))
      .send({ role: "buyer" })
      .expect(200);
    await request(app)
      .patch(`/api/admin/users/${admin.id.toHexString()}/role`)
      .set(auth(adminToken))
      .send({ role: "buyer" })
      .expect(409);
    expect((await db.collection("users").findOne({ _id: admin.id }))?.role).toBe("admin");
  });

  it("lets admins block and unblock users and denies blocked accounts all protected actions", async () => {
    const sellerId = sellerA.id.toHexString();
    await request(app)
      .patch(`/api/admin/users/${sellerId}/status`)
      .set(auth(adminToken))
      .send({ status: "blocked" })
      .expect(400);
    await request(app)
      .patch(`/api/admin/users/${sellerId}/status`)
      .set(auth(sellerAToken))
      .send({ status: "suspended" })
      .expect(403);

    const blockedSeller = await request(app)
      .patch(`/api/admin/users/${sellerId}/status`)
      .set(auth(adminToken))
      .send({ status: "suspended" })
      .expect(200);
    expect(blockedSeller.body.data).toMatchObject({ id: sellerId, status: "suspended" });
    expect((await db.collection("users").findOne({ _id: sellerA.id }))?.status).toBe("suspended");

    const blockedProfile = await request(app).get("/api/me").set(auth(sellerAToken)).expect(403);
    expect(blockedProfile.body.error.code).toBe(ERROR_CODES.ACCOUNT_BLOCKED);
    await request(app).get("/api/dashboard/overview").set(auth(sellerAToken)).expect(403);
    await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(productBody(categoryId, assetKey(sellerId)))
      .expect(403);
    await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(sellerAToken))
      .send({ fileName: "kit.zip", mimeType: "application/zip", sizeBytes: 1024 })
      .expect(403);

    await request(app)
      .patch(`/api/admin/users/${sellerId}/status`)
      .set(auth(adminToken))
      .send({ status: "active" })
      .expect(200);
    await request(app).get("/api/me").set(auth(sellerAToken)).expect(200);
    await request(app).get("/api/dashboard/overview").set(auth(sellerAToken)).expect(200);

    const buyerId = buyer.id.toHexString();
    await request(app)
      .patch(`/api/admin/users/${buyerId}/status`)
      .set(auth(adminToken))
      .send({ status: "suspended" })
      .expect(200);
    await request(app).post("/api/orders/checkout").set(auth(buyerToken)).send({}).expect(403);
    await request(app).get("/api/orders/me").set(auth(buyerToken)).expect(403);
    await request(app)
      .patch(`/api/admin/users/${buyerId}/status`)
      .set(auth(adminToken))
      .send({ status: "active" })
      .expect(200);
    await request(app).get("/api/orders/me").set(auth(buyerToken)).expect(200);

    const lastAdminBlock = await request(app)
      .patch(`/api/admin/users/${admin.id.toHexString()}/status`)
      .set(auth(adminToken))
      .send({ status: "suspended" })
      .expect(409);
    expect(lastAdminBlock.body.error.code).toBe(ERROR_CODES.CONFLICT);
    expect((await db.collection("users").findOne({ _id: admin.id }))?.status).toBe("active");
  });

  it("lets only admins manage categories and keeps inactive ones off the public list", async () => {
    await request(app)
      .post("/api/admin/categories")
      .set(auth(sellerAToken))
      .send({ name: "Nope", slug: "nope" })
      .expect(403);

    const created = await request(app)
      .post("/api/admin/categories")
      .set(auth(adminToken))
      .send({ name: "Templates", slug: "templates" })
      .expect(201);
    expect(created.body.data).toMatchObject({ slug: "templates", isActive: true });

    const duplicate = await request(app)
      .post("/api/admin/categories")
      .set(auth(adminToken))
      .send({ name: "Duplicate", slug: "templates" })
      .expect(409);
    expect(duplicate.body.error.code).toBe(ERROR_CODES.CONFLICT);

    await request(app)
      .post("/api/admin/categories")
      .set(auth(adminToken))
      .send({ name: "Orphan", slug: "orphan", parentId: new ObjectId().toHexString() })
      .expect(400);

    const id = created.body.data.id as string;
    await request(app)
      .patch(`/api/admin/categories/${id}`)
      .set(auth(adminToken))
      .send({ name: "Updated Templates" })
      .expect(200);
    expect((await db.collection("categories").findOne({ _id: new ObjectId(id) }))?.name).toBe(
      "Updated Templates",
    );

    await request(app).delete(`/api/admin/categories/${id}`).set(auth(adminToken)).expect(200);
    const publicCategories = await request(app).get("/api/categories").expect(200);
    expect(
      publicCategories.body.data.some((item: { slug: string }) => item.slug === "templates"),
    ).toBe(false);

    const inactiveCategories = await request(app)
      .get("/api/admin/categories")
      .set(auth(adminToken))
      .expect(200);
    expect(
      inactiveCategories.body.data.find((item: { id: string }) => item.id === id)?.isActive,
    ).toBe(false);

    await request(app)
      .post(`/api/admin/categories/${id}/activate`)
      .set(auth(sellerAToken))
      .expect(403);
    await request(app)
      .post(`/api/admin/categories/${id}/activate`)
      .set(auth(adminToken))
      .expect(200);

    const reactivatedCategories = await request(app).get("/api/categories").expect(200);
    expect(
      reactivatedCategories.body.data.some((item: { slug: string }) => item.slug === "templates"),
    ).toBe(true);
  });

  it("submits once, resubmits on rejection, and promotes on approval", async () => {
    const body = {
      storeName: "Applicant Studio",
      description: "We create high quality design assets for product teams.",
      contactEmail: "applicant@studio.test",
    };
    const first = await request(app)
      .post("/api/seller-applications")
      .set(auth(applicantToken))
      .send(body)
      .expect(201);
    expect(first.body.data.status).toBe("pending");

    await request(app)
      .post("/api/seller-applications")
      .set(auth(applicantToken))
      .send({ ...body, role: "admin" })
      .expect(400);

    await request(app)
      .post("/api/seller-applications")
      .set(auth(applicantToken))
      .send({ ...body, storeName: "Applicant Studio 2" })
      .expect(201);
    expect(await db.collection("sellerApplications").countDocuments({ userId: applicant.id })).toBe(
      1,
    );

    const id = first.body.data.id as string;
    await request(app)
      .post(`/api/admin/applications/${id}/reject`)
      .set(auth(adminToken))
      .send({ reason: "Please add more detail about your catalogue" })
      .expect(200);
    const rejected = await request(app)
      .get("/api/seller-applications/me")
      .set(auth(applicantToken))
      .expect(200);
    expect(rejected.body.data).toMatchObject({
      status: "rejected",
      rejectionReason: "Please add more detail about your catalogue",
    });

    await request(app)
      .post("/api/seller-applications")
      .set(auth(applicantToken))
      .send(body)
      .expect(201);
    const pending = await request(app)
      .get("/api/seller-applications/me")
      .set(auth(applicantToken))
      .expect(200);
    expect(pending.body.data.status).toBe("pending");
    expect(pending.body.data.rejectionReason).toBeUndefined();

    await request(app)
      .post(`/api/admin/applications/${id}/approve`)
      .set(auth(adminToken))
      .expect(200);
    expect((await db.collection("users").findOne({ _id: applicant.id }))?.role).toBe("seller");
    await request(app)
      .post("/api/seller-applications")
      .set(auth(applicantToken))
      .send(body)
      .expect(403);

    await request(app)
      .post(`/api/admin/applications/${id}/approve`)
      .set(auth(adminToken))
      .expect(409);
  });

  it("issues scoped, short-lived upload URLs only to sellers", async () => {
    const ticket = await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(sellerAToken))
      .send({ fileName: "kit.zip", mimeType: "application/zip", sizeBytes: 1024 })
      .expect(200);
    expect(ticket.body.data.fileKey).toContain(`sellers/${sellerA.id.toHexString()}/`);
    expect(ticket.body.data.method).toBe("PUT");
    expect(ticket.body.data.uploadUrl).toBeNull();

    await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(buyerToken))
      .send({ fileName: "kit.zip", mimeType: "application/zip", sizeBytes: 1024 })
      .expect(403);
    await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(adminToken))
      .send({ fileName: "kit.zip", mimeType: "application/zip", sizeBytes: 1024 })
      .expect(403);
    await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(sellerAToken))
      .send({ fileName: "malware.exe", mimeType: "application/x-msdownload", sizeBytes: 10 })
      .expect(400);
  });

  it("enforces ownership on every seller product operation", async () => {
    const created = await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(productBody(categoryId, assetKey(sellerA.id.toHexString())))
      .expect(201);
    const id = created.body.data.id as string;
    expect(created.body.data.status).toBe("draft");
    expect(JSON.stringify(created.body.data)).not.toContain("fileKey");

    await request(app).get(`/api/seller/products/${id}`).set(auth(sellerBToken)).expect(404);
    await request(app)
      .patch(`/api/seller/products/${id}`)
      .set(auth(sellerBToken))
      .send({ price: 1 })
      .expect(404);
    await request(app)
      .post(`/api/seller/products/${id}/submit`)
      .set(auth(sellerBToken))
      .expect(404);
    await request(app).delete(`/api/seller/products/${id}`).set(auth(sellerBToken)).expect(404);

    await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(productBody(categoryId, assetKey(sellerB.id.toHexString())))
      .expect(400);
    await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(productBody(new ObjectId().toHexString(), assetKey(sellerA.id.toHexString())))
      .expect(400);
    await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(productBody(categoryId, assetKey(sellerA.id.toHexString()), { status: "approved" }))
      .expect(400);

    const mine = await request(app).get("/api/seller/products").set(auth(sellerAToken)).expect(200);
    const other = await request(app)
      .get("/api/seller/products")
      .set(auth(sellerBToken))
      .expect(200);
    expect(mine.body.data.some((item: { id: string }) => item.id === id)).toBe(true);
    expect(other.body.data.some((item: { id: string }) => item.id === id)).toBe(false);
  });

  it("lets only paid buyers review once and updates the product rating", async () => {
    const { id, slug } = await createSubmittedProduct();
    await request(app)
      .post(`/api/admin/products/${id}/approve`)
      .set(auth(adminToken))
      .expect(200);

    const input = {
      productId: id,
      rating: 5,
      title: "Great product",
      body: "This product was useful and easy to customize.",
    };

    await request(app)
      .post("/api/reviews")
      .set(auth(buyerToken))
      .send(input)
      .expect(403);

    const orderId = new ObjectId();
    const now = new Date();
    await db.collection("orders").insertOne({
      _id: orderId,
      orderNumber: `PM-REVIEW-${orderId.toHexString()}`,
      buyerId: buyer.id,
      items: [
        {
          productId: new ObjectId(id),
          sellerId: sellerA.id,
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
      purchaseKey: `${buyer.id.toHexString()}:${id}`,
      createdAt: now,
      updatedAt: now,
    });

    const beforeReview = await request(app)
      .get(`/api/products/${slug}`)
      .set(auth(buyerToken))
      .expect(200);
    expect(beforeReview.body.data).toMatchObject({
      isOwned: true,
      hasReviewed: false,
    });

    const created = await request(app)
      .post("/api/reviews")
      .set(auth(buyerToken))
      .send(input)
      .expect(201);
    expect(created.body.data).toMatchObject({
      productId: id,
      rating: 5,
      title: "Great product",
      buyerName: "Buyer One",
    });

    const product = await db.collection("products").findOne({ _id: new ObjectId(id) });
    expect(product).toMatchObject({ averageRating: 5, reviewCount: 1 });

    await request(app)
      .post("/api/reviews")
      .set(auth(buyerToken))
      .send(input)
      .expect(409);

    const afterReview = await request(app)
      .get(`/api/products/${slug}`)
      .set(auth(buyerToken))
      .expect(200);
    expect(afterReview.body.data).toMatchObject({
      isOwned: true,
      hasReviewed: true,
      averageRating: 5,
      reviewCount: 1,
    });
    expect(afterReview.body.data.reviews[0].body).toBe(input.body);
  });

  it("publishes only approved products, re-reviews edits, and records rejection reasons", async () => {
    const { id, slug } = await createSubmittedProduct();

    await request(app).get(`/api/products/${slug}`).expect(404);
    const before = await request(app).get("/api/products").expect(200);
    expect(before.body.data.items.some((item: { slug: string }) => item.slug === slug)).toBe(false);

    await request(app)
      .post(`/api/admin/products/${id}/approve`)
      .set(auth(sellerAToken))
      .expect(403);
    const noReason = await request(app)
      .post(`/api/admin/products/${id}/reject`)
      .set(auth(adminToken))
      .send({})
      .expect(400);
    expect(noReason.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    await request(app).post(`/api/admin/products/${id}/approve`).set(auth(adminToken)).expect(200);
    await request(app).get(`/api/products/${slug}`).expect(200);
    const after = await request(app).get("/api/products").expect(200);
    expect(after.body.data.items.some((item: { slug: string }) => item.slug === slug)).toBe(true);

    await request(app)
      .patch(`/api/seller/products/${id}`)
      .set(auth(sellerAToken))
      .send({ price: 3999 })
      .expect(200);
    expect((await db.collection("products").findOne({ _id: new ObjectId(id) }))?.status).toBe(
      "pending_review",
    );
    await request(app).get(`/api/products/${slug}`).expect(404);

    await request(app).post(`/api/admin/products/${id}/approve`).set(auth(adminToken)).expect(200);
    const double = await request(app)
      .post(`/api/admin/products/${id}/approve`)
      .set(auth(adminToken))
      .expect(409);
    expect(double.body.error.code).toBe(ERROR_CODES.CONFLICT);

    await request(app)
      .patch(`/api/seller/products/${id}`)
      .set(auth(sellerAToken))
      .send({ description: "A completely refreshed description for this dashboard template." })
      .expect(200);
    await request(app)
      .post(`/api/admin/products/${id}/reject`)
      .set(auth(adminToken))
      .send({ reason: "Description is still too vague" })
      .expect(200);
    expect(
      await db.collection("products").findOne({
        _id: new ObjectId(id),
        status: "rejected",
        rejectionReason: "Description is still too vague",
      }),
    ).not.toBeNull();
    const sellerProducts = await request(app)
      .get("/api/dashboard/products?status=rejected")
      .set(auth(sellerAToken))
      .expect(200);
    expect(
      sellerProducts.body.data.items.find((product: { id: string }) => product.id === id)
        ?.rejectionReason,
    ).toBe("Description is still too vague");
    await request(app).get(`/api/products/${slug}`).expect(404);

    await request(app).delete(`/api/seller/products/${id}`).set(auth(sellerAToken)).expect(200);
    await request(app).get(`/api/products/${slug}`).expect(404);

    const restored = await request(app)
      .post(`/api/seller/products/${id}/submit`)
      .set(auth(sellerAToken))
      .expect(200);
    expect(restored.body.data).toMatchObject({
      status: "pending_review",
      isActive: true,
    });
  });

  it("lists product table details and archives or safely deletes products as an admin", async () => {
    const { id } = await createSubmittedProduct();
    const pending = await request(app)
      .get("/api/admin/products?status=pending_review")
      .set(auth(adminToken))
      .expect(200);
    expect(pending.body.data.find((product: { id: string }) => product.id === id)).toMatchObject({
      categoryName: "UI Kits",
      seller: { name: "Seller One" },
    });
    expect(
      pending.body.data.find((product: { id: string }) => product.id === id).submittedAt,
    ).toEqual(expect.any(String));

    await request(app)
      .post(`/api/admin/products/${id}/archive`)
      .set(auth(sellerAToken))
      .expect(403);
    await request(app).post(`/api/admin/products/${id}/archive`).set(auth(adminToken)).expect(200);

    const archived = await request(app)
      .get("/api/admin/products?status=archived")
      .set(auth(adminToken))
      .expect(200);
    expect(archived.body.data.find((product: { id: string }) => product.id === id)).toMatchObject({
      status: "pending_review",
      isActive: false,
    });
    const stillPending = await request(app)
      .get("/api/admin/products?status=pending_review")
      .set(auth(adminToken))
      .expect(200);
    expect(stillPending.body.data.some((product: { id: string }) => product.id === id)).toBe(false);

    await request(app).delete(`/api/admin/products/${id}`).set(auth(adminToken)).expect(200);
    expect(await db.collection("products").findOne({ _id: new ObjectId(id) })).toBeNull();

    const referenced = await createSubmittedProduct();
    await db.collection("orders").insertOne({
      buyerId: buyer.id,
      items: [{ productId: new ObjectId(referenced.id) }],
      createdAt: new Date(),
    });
    const protectedProduct = await request(app)
      .delete(`/api/admin/products/${referenced.id}`)
      .set(auth(adminToken))
      .expect(409);
    expect(protectedProduct.body.error.message).toContain("order or review history");
    expect(
      await db.collection("products").findOne({ _id: new ObjectId(referenced.id) }),
    ).not.toBeNull();
  });

  it("keeps order item name and price snapshots after a product changes", async () => {
    const created = await request(app)
      .post("/api/seller/products")
      .set(auth(sellerAToken))
      .send(
        productBody(categoryId, assetKey(sellerA.id.toHexString()), {
          title: "Original Snapshot Name",
          price: 1234,
        }),
      )
      .expect(201);
    const id = created.body.data.id as string;

    const orderId = new ObjectId();
    const now = new Date();
    await db.collection("orders").insertOne({
      _id: orderId,
      orderNumber: `PM-MGMT-${orderId.toHexString()}`,
      buyerId: buyer.id,
      items: [
        {
          productId: new ObjectId(id),
          sellerId: sellerA.id,
          title: "Original Snapshot Name",
          price: 1234,
          currency: "USD",
          fileName: "kit.zip",
        },
      ],
      subtotal: 1234,
      total: 1234,
      currency: "USD",
      status: "paid",
      paymentProvider: "stripe",
      purchaseKey: `${buyer.id.toHexString()}:${id}`,
      createdAt: now,
      updatedAt: now,
    });

    await request(app)
      .patch(`/api/seller/products/${id}`)
      .set(auth(sellerAToken))
      .send({ title: "Renamed Product", price: 9999 })
      .expect(200);

    const order = await db.collection("orders").findOne({ _id: orderId });
    expect(order?.items[0]).toMatchObject({ title: "Original Snapshot Name", price: 1234 });

    const owned = await request(app)
      .get("/api/me/owned-products")
      .set(auth(buyerToken))
      .expect(200);
    expect(owned.body.data.productIds).toContain(id);
  });
});
