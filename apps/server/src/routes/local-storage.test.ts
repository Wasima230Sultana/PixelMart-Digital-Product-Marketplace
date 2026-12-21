import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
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

describe("development-only local private storage", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let seller: SeededUser;
  let buyer: SeededUser;
  let otherBuyer: SeededUser;
  let sellerToken: string;
  let buyerToken: string;
  let otherToken: string;
  let localDir: string;
  let productId: string;
  let uploadedKey: string;

  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });
  const bytes = Buffer.from("private-bytes");

  beforeAll(async () => {
    localDir = join(tmpdir(), `pixelmart-storage-${Date.now()}`);
    fixture = await createManagementFixture({
      nodeEnv: "development",
      storageProvider: "local",
      localDir,
    });
    app = fixture.app;
    db = fixture.db;

    seller = await fixture.seedUser({
      authUserId: "local-seller",
      email: "local-seller@pixelmart.test",
      role: "seller",
      displayName: "Local Seller",
      storeName: "Local Store",
    });
    buyer = await fixture.seedUser({
      authUserId: "local-buyer",
      email: "local-buyer@pixelmart.test",
      role: "buyer",
    });
    otherBuyer = await fixture.seedUser({
      authUserId: "local-other",
      email: "local-other@pixelmart.test",
      role: "buyer",
    });
    [sellerToken, buyerToken, otherToken] = await Promise.all([
      fixture.tokenFor(seller.authUserId),
      fixture.tokenFor(buyer.authUserId),
      fixture.tokenFor(otherBuyer.authUserId),
    ]);
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  it("issues a signed API URL and writes the file outside the public folder", async () => {
    const ticket = await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(sellerToken))
      .send({ fileName: "kit.zip", mimeType: "application/zip", sizeBytes: bytes.length })
      .expect(200);

    uploadedKey = ticket.body.data.fileKey as string;
    expect(uploadedKey).toContain(`sellers/${seller.id.toHexString()}/`);

    const url = new URL(ticket.body.data.uploadUrl as string);
    expect(url.pathname).toBe("/api/storage/upload");
    expect(url.searchParams.get("token")).toBeTruthy();

    await request(app)
      .put(`${url.pathname}${url.search}`)
      .set("Content-Type", "application/zip")
      .send(bytes)
      .expect(204);

    const path = resolve(localDir, ...uploadedKey.split("/"));
    expect(await readFile(path)).toEqual(bytes);
    expect(path).not.toContain(join("apps", "web", "public"));
  });

  it("rejects tampered links, wrong sizes and a second buyer's key", async () => {
    const ticket = await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(sellerToken))
      .send({ fileName: "again.zip", mimeType: "application/zip", sizeBytes: bytes.length })
      .expect(200);
    const url = new URL(ticket.body.data.uploadUrl as string);

    await request(app)
      .put(`${url.pathname}?token=tampered`)
      .set("Content-Type", "application/zip")
      .send(bytes)
      .expect(401);

    await request(app)
      .put(`${url.pathname}${url.search}`)
      .set("Content-Type", "application/zip")
      .send(Buffer.from("too-big-for-ticket"))
      .expect(400);

    // A token whose key is not under the seller's own prefix is refused.
    const { createStorageToken } = await import("../lib/storage-token.js");
    const forged = createStorageToken(
      {
        purpose: "put",
        key: `sellers/${new ObjectId().toHexString()}/stolen.zip`,
        sellerId: seller.id.toHexString(),
        sizeBytes: bytes.length,
        exp: Math.floor(Date.now() / 1000) + 60,
      },
      "test-only-secret-at-least-32-characters",
    );
    await request(app)
      .put(`/api/storage/upload?token=${encodeURIComponent(forged)}`)
      .set("Content-Type", "application/zip")
      .send(bytes)
      .expect(403);
  });

  it("streams downloads only to paid owners through a private endpoint", async () => {
    const now = new Date();
    productId = new ObjectId().toHexString();
    await db.collection("products").insertOne({
      _id: new ObjectId(productId),
      sellerId: seller.id,
      categoryId: new ObjectId(),
      title: "Local Download Kit",
      slug: "local-download-kit",
      shortDescription: "A kit stored on local development disk.",
      description: "A complete kit stored privately during local development.",
      price: 1000,
      currency: "USD",
      galleryImageUrls: [],
      tags: [],
      digitalAsset: {
        fileKey: uploadedKey,
        fileName: "kit.zip",
        mimeType: "application/zip",
        sizeBytes: bytes.length,
      },
      status: "approved",
      averageRating: 0,
      reviewCount: 0,
      salesCount: 1,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    const paid = await request(app)
      .get(`/api/products/${productId}/download`)
      .set(auth(otherToken))
      .expect(403);
    expect(paid.body.error.code).toBe("FORBIDDEN");

    await db.collection("orders").insertOne({
      _id: new ObjectId(),
      orderNumber: `PM-LOCAL-${Date.now()}`,
      buyerId: buyer.id,
      items: [
        {
          productId: new ObjectId(productId),
          sellerId: seller.id,
          title: "Local Download Kit",
          price: 1000,
          currency: "USD",
          fileName: "kit.zip",
        },
      ],
      subtotal: 1000,
      total: 1000,
      currency: "USD",
      status: "paid",
      paymentProvider: "stripe",
      purchaseKey: `${buyer.id.toHexString()}:${productId}`,
      createdAt: now,
      updatedAt: now,
    });

    const ticket = await request(app)
      .get(`/api/products/${productId}/download`)
      .set(auth(buyerToken))
      .expect(200);
    const url = new URL(ticket.body.data.url as string);
    expect(url.pathname).toBe("/api/storage/download");

    const response = await request(app).get(`${url.pathname}${url.search}`).expect(200);
    expect(response.headers["content-disposition"]).toContain("attachment");
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(Buffer.from(response.body).toString()).toBe(bytes.toString());

    await request(app).get(url.pathname).expect(401);
  });
});
