import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "@pixelmart/shared";
import type { StripeGateway } from "../lib/stripe.js";
import {
  createManagementFixture,
  type ManagementFixture,
  type SeededUser,
} from "../test/management-fixture.js";

interface FakeSession {
  id: string;
  status: "complete" | "open" | "expired";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  payment_intent: string;
  amount_total: number;
  currency: string;
}

function fakeStripe() {
  let counter = 0;
  const sessions = new Map<string, FakeSession>();
  const successUrls: string[] = [];

  const gateway: StripeGateway = {
    async createCheckoutSession(input) {
      counter += 1;
      successUrls.push(input.successUrl);
      const id = `cs_test_${counter}`;
      sessions.set(id, {
        id,
        status: "open",
        payment_status: "unpaid",
        payment_intent: `pi_test_${counter}`,
        amount_total: input.items.reduce((sum, item) => sum + item.unitAmount, 0),
        currency: input.currency,
      });
      return { id, url: `https://checkout.stripe.com/c/pay/${id}` };
    },
    async retrieveCheckoutSession(sessionId) {
      const session = sessions.get(sessionId);
      if (!session) throw new Error(`Unknown fake session: ${sessionId}`);
      return { ...session };
    },
  };

  return {
    gateway,
    successUrls,
    markPaid: (sessionId: string) => {
      const session = sessions.get(sessionId);
      if (!session) throw new Error("Missing session");
      session.status = "complete";
      session.payment_status = "paid";
    },
    markFailed: (sessionId: string) => {
      const session = sessions.get(sessionId);
      if (!session) throw new Error("Missing session");
      session.status = "complete";
      session.payment_status = "unpaid";
    },
    markExpired: (sessionId: string) => {
      const session = sessions.get(sessionId);
      if (!session) throw new Error("Missing session");
      session.status = "expired";
    },
    tamperAmount: (sessionId: string, amount: number) => {
      const session = sessions.get(sessionId);
      if (!session) throw new Error("Missing session");
      session.amount_total = amount;
    },
  };
}

describe("buyer checkout, verified payment fulfillment and order ownership", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let seller: SeededUser;
  let buyer: SeededUser;
  let buyer2: SeededUser;
  let admin: SeededUser;
  let suspended: SeededUser;
  let buyerToken: string;
  let buyer2Token: string;
  let sellerToken: string;
  let adminToken: string;
  let suspendedToken: string;
  let productA: string;
  let productB: string;
  let stripe: ReturnType<typeof fakeStripe>;
  let setStripeGatewayForTests: (gateway: StripeGateway | undefined) => void;

  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    fixture = await createManagementFixture({
      stripeSuccessUrl: "http://localhost:3000/checkout/success",
    });
    app = fixture.app;
    db = fixture.db;
    // Import after the fixture sets env: `stripe.js` pulls in `logger.js`,
    // which caches env at module load.
    ({ setStripeGatewayForTests } = await import("../lib/stripe.js"));
    stripe = fakeStripe();
    setStripeGatewayForTests(stripe.gateway);

    seller = await fixture.seedUser({
      authUserId: "orders-seller",
      email: "orders-seller@pixelmart.test",
      role: "seller",
      storeName: "Orders Studio",
    });
    buyer = await fixture.seedUser({
      authUserId: "orders-buyer",
      email: "orders-buyer@pixelmart.test",
      role: "buyer",
    });
    buyer2 = await fixture.seedUser({
      authUserId: "orders-buyer-2",
      email: "orders-buyer-2@pixelmart.test",
      role: "buyer",
    });
    admin = await fixture.seedUser({
      authUserId: "orders-admin",
      email: "orders-admin@pixelmart.test",
      role: "admin",
    });
    suspended = await fixture.seedUser({
      authUserId: "orders-suspended",
      email: "orders-suspended@pixelmart.test",
      role: "buyer",
      status: "suspended",
    });

    [sellerToken, buyerToken, buyer2Token, adminToken, suspendedToken] = await Promise.all([
      fixture.tokenFor(seller.authUserId),
      fixture.tokenFor(buyer.authUserId),
      fixture.tokenFor(buyer2.authUserId),
      fixture.tokenFor(admin.authUserId),
      fixture.tokenFor(suspended.authUserId),
    ]);

    const now = new Date();
    await db.collection("categories").insertOne({
      _id: new ObjectId(),
      name: "Templates",
      slug: "templates",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    // Seller product creation validates the category; use a real active one.
    const category = await db.collection("categories").findOne({ slug: "templates" });
    const categoryId = category!._id.toHexString();
    // Patch helper to use the seeded category.
    productA = await createApprovedWithCategory("Starter Kit", 2500, categoryId);
    productB = await createApprovedWithCategory("Pro Kit", 4000, categoryId);
  }, 120_000);

  async function createApprovedWithCategory(
    title: string,
    price: number,
    categoryId: string,
  ): Promise<string> {
    const created = await request(app)
      .post("/api/seller/products")
      .set(auth(sellerToken))
      .send({
        categoryId,
        title,
        shortDescription: "A polished digital asset for productive teams.",
        description: "A complete digital asset with many reusable components and docs.",
        price,
        tags: ["digital"],
        galleryImageUrls: [],
        digitalAsset: {
          fileKey: `sellers/${seller.id.toHexString()}/${title}.zip`,
          fileName: `${title}.zip`,
          mimeType: "application/zip",
          sizeBytes: 1024,
        },
      })
      .expect(201);
    const id = created.body.data.id as string;
    await request(app).post(`/api/seller/products/${id}/submit`).set(auth(sellerToken)).expect(200);
    await request(app).post(`/api/admin/products/${id}/approve`).set(auth(adminToken)).expect(200);
    return id;
  }

  afterAll(async () => {
    setStripeGatewayForTests(undefined);
    await fixture.close();
  });

  it("restricts checkout to active buyers and rejects client prices", async () => {
    for (const token of [sellerToken, adminToken, suspendedToken]) {
      await request(app)
        .post("/api/orders/checkout")
        .set(auth(token))
        .send({ productIds: [productA] })
        .expect(403);
    }
    await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyerToken))
      .send({ productIds: [productA], total: 1 })
      .expect(400);
    await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyerToken))
      .send({ productIds: [productA, productA] })
      .expect(400);
    await request(app)
      .post("/api/orders/checkout")
      .send({ productIds: [productA] })
      .expect(401);
  });

  it("grants downloads and ownership only after a verified paid session, idempotently", async () => {
    const checkout = await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyerToken))
      .send({ productIds: [productA, productB] })
      .expect(200);
    const { orderId, sessionId, total, publishableKey, orderNumber } = checkout.body.data;
    expect(total).toBe(6500);
    expect(stripe.successUrls[0]).toBe(
      "http://localhost:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    );
    expect(publishableKey).toMatch(/^pk_test_/);
    expect(orderNumber).toMatch(/^PM-\d{8}-[A-F0-9]{8}$/);

    const pending = await request(app)
      .get(`/api/orders/${orderId}`)
      .set(auth(buyerToken))
      .expect(200);
    expect(pending.body.data.status).toBe("pending_payment");
    expect(pending.body.data.items).toHaveLength(2);
    expect(pending.body.data.transactionReference).toBe(sessionId);
    expect(pending.body.data.items[0].slug).toMatch(/^starter-kit-/);
    expect(pending.body.data.items[1].slug).toMatch(/^pro-kit-/);

    // No entitlement before verification.
    await request(app).get(`/api/products/${productA}/download`).set(auth(buyerToken)).expect(403);
    expect(
      (await request(app).get("/api/me/owned-products").set(auth(buyerToken)).expect(200)).body.data
        .productIds,
    ).toEqual([]);

    // Open session cannot be fulfilled.
    const open = await request(app)
      .post("/api/orders/verify")
      .set(auth(buyerToken))
      .send({ sessionId })
      .expect(200);
    expect(open.body.data.status).toBe("pending_payment");
    await request(app).get(`/api/products/${productA}/download`).set(auth(buyerToken)).expect(403);

    // Another buyer cannot verify this session.
    await request(app)
      .post("/api/orders/verify")
      .set(auth(buyer2Token))
      .send({ sessionId })
      .expect(403);

    stripe.markPaid(sessionId);
    const paid = await request(app)
      .post("/api/orders/verify")
      .set(auth(buyerToken))
      .send({ sessionId })
      .expect(200);
    expect(paid.body.data.status).toBe("paid");
    expect(paid.body.data.order.total).toBe(6500);
    expect(paid.body.data.order.transactionReference).toMatch(/^pi_test_/);

    const ticket = await request(app)
      .get(`/api/products/${productA}/download`)
      .set(auth(buyerToken))
      .expect(200);
    expect(ticket.body.data.url).toBeNull();
    expect(ticket.body.data.expiresIn).toBe(0);
    expect(ticket.body.data.message).toContain("currently unavailable for download");
    expect(
      (await request(app).get("/api/me/owned-products").set(auth(buyerToken)).expect(200)).body.data
        .productIds,
    ).toEqual(expect.arrayContaining([productA, productB]));

    const sales = await (async () => {
      const docs = await db
        .collection("products")
        .find({ _id: { $in: [new ObjectId(productA), new ObjectId(productB)] } })
        .toArray();
      return docs.map((doc) => doc.salesCount);
    })();
    expect(sales).toEqual([1, 1]);

    // Replay / refresh of the success page never double-fulfills.
    const replay = await request(app)
      .post("/api/orders/verify")
      .set(auth(buyerToken))
      .send({ sessionId })
      .expect(200);
    expect(replay.body.data.status).toBe("paid");
    const salesAfter = await db
      .collection("products")
      .find({ _id: { $in: [new ObjectId(productA), new ObjectId(productB)] } })
      .toArray();
    expect(salesAfter.map((doc) => doc.salesCount)).toEqual([1, 1]);

    // Already purchased blocks another checkout.
    const blocked = await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyerToken))
      .send({ productIds: [productA] })
      .expect(409);
    expect(blocked.body.error.code).toBe(ERROR_CODES.ALREADY_OWNED);
  });

  it("reuses an abandoned pending order with a renewed Stripe session", async () => {
    const first = await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyer2Token))
      .send({ productIds: [productA] })
      .expect(200);

    const second = await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyer2Token))
      .send({ productIds: [productA] })
      .expect(200);

    expect(second.body.data.orderId).toBe(first.body.data.orderId);
    expect(second.body.data.orderNumber).toBe(first.body.data.orderNumber);
    expect(second.body.data.sessionId).not.toBe(first.body.data.sessionId);
    expect(second.body.data.total).toBe(2500);

    stripe.markPaid(second.body.data.sessionId);
    await request(app)
      .post("/api/orders/verify")
      .set(auth(buyer2Token))
      .send({ sessionId: second.body.data.sessionId })
      .expect(200);
    expect(
      (await request(app).get("/api/orders/me").set(auth(buyer2Token)).expect(200)).body.data,
    ).toHaveLength(1);
  });

  it("marks expired, failed and mismatched payments as failed without granting downloads", async () => {
    const newBuyer = await fixture.seedUser({
      authUserId: "orders-buyer-3",
      email: "orders-buyer-3@pixelmart.test",
      role: "buyer",
    });
    const token = await fixture.tokenFor(newBuyer.authUserId);

    const expired = await request(app)
      .post("/api/orders/checkout")
      .set(auth(token))
      .send({ productIds: [productB] })
      .expect(200);
    stripe.markExpired(expired.body.data.sessionId);
    const expiredResult = await request(app)
      .post("/api/orders/verify")
      .set(auth(token))
      .send({ sessionId: expired.body.data.sessionId })
      .expect(200);
    expect(expiredResult.body.data.status).toBe("failed");
    await request(app).get(`/api/products/${productB}/download`).set(auth(token)).expect(403);

    // Retry after failure creates a fresh checkout.
    const retry = await request(app)
      .post("/api/orders/checkout")
      .set(auth(token))
      .send({ productIds: [productB] })
      .expect(200);
    expect(retry.body.data.orderId).not.toBe(expired.body.data.orderId);
    stripe.markFailed(retry.body.data.sessionId);
    const failedResult = await request(app)
      .post("/api/orders/verify")
      .set(auth(token))
      .send({ sessionId: retry.body.data.sessionId })
      .expect(200);
    expect(failedResult.body.data.status).toBe("failed");

    const mismatch = await request(app)
      .post("/api/orders/checkout")
      .set(auth(token))
      .send({ productIds: [productB] })
      .expect(200);
    stripe.tamperAmount(mismatch.body.data.sessionId, 1);
    await request(app)
      .post("/api/orders/verify")
      .set(auth(token))
      .send({ sessionId: mismatch.body.data.sessionId })
      .expect(409);
    await request(app).get(`/api/products/${productB}/download`).set(auth(token)).expect(403);
  });

  it("scopes order history and detail reads to the owning buyer", async () => {
    const mine = await request(app).get("/api/orders/me").set(auth(buyerToken)).expect(200);
    expect(mine.body.data).toHaveLength(1);

    const other = await request(app).get("/api/orders/me").set(auth(adminToken)).expect(200);
    expect(other.body.data).toHaveLength(0);

    const orderId = mine.body.data[0].id as string;
    await request(app).get(`/api/orders/${orderId}`).set(auth(buyer2Token)).expect(404);
    await request(app).get(`/api/orders/${orderId}`).set(auth(buyerToken)).expect(200);
  });

  it("requires Stripe verification before an admin can confirm a payment", async () => {
    const before = await db.collection("products").findOne({ _id: new ObjectId(productB) });
    const salesBefore = before?.salesCount ?? 0;
    const start = await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyer2Token))
      .send({ productIds: [productB] })
      .expect(200);
    const orderId = start.body.data.orderId as string;
    const sessionId = start.body.data.sessionId as string;

    await request(app)
      .post(`/api/admin/orders/${orderId}/confirm-payment`)
      .set(auth(buyerToken))
      .expect(403);
    await request(app)
      .post(`/api/admin/orders/${orderId}/confirm-payment`)
      .set(auth(sellerToken))
      .expect(403);

    await request(app)
      .post(`/api/admin/orders/${orderId}/confirm-payment`)
      .set(auth(adminToken))
      .expect(409);
    const unverifiedOrder = await db.collection("orders").findOne({ _id: new ObjectId(orderId) });
    expect(unverifiedOrder?.status).toBe("pending_payment");
    expect(unverifiedOrder?.adminConfirmedBy).toBeUndefined();
    expect(
      (await db.collection("products").findOne({ _id: new ObjectId(productB) }))?.salesCount,
    ).toBe(salesBefore);

    stripe.markPaid(sessionId);
    const confirmed = await request(app)
      .post(`/api/admin/orders/${orderId}/confirm-payment`)
      .set(auth(adminToken))
      .expect(200);
    expect(confirmed.body.data.status).toBe("paid");
    const verifiedOrder = await db.collection("orders").findOne({ _id: new ObjectId(orderId) });
    expect(verifiedOrder?.adminConfirmedBy).toBe(admin.id.toHexString());

    // Replay is idempotent: no duplicate sales counter or ownership changes.
    const replay = await request(app)
      .post(`/api/admin/orders/${orderId}/confirm-payment`)
      .set(auth(adminToken))
      .expect(200);
    expect(replay.body.data.status).toBe("paid");
    const product = await db.collection("products").findOne({ _id: new ObjectId(productB) });
    expect(product?.salesCount).toBe(salesBefore + 1);

    const ticket = await request(app)
      .get(`/api/products/${productB}/download`)
      .set(auth(buyer2Token))
      .expect(200);
    expect(ticket.body.data.url).toBeNull();
    expect(ticket.body.data.message).toContain("currently unavailable for download");
    await request(app)
      .post("/api/orders/checkout")
      .set(auth(buyer2Token))
      .send({ productIds: [productB] })
      .expect(409);
  });
});
