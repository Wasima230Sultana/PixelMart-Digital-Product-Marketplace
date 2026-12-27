import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getStorage } from "../lib/storage.js";
import {
  createManagementFixture,
  type ManagementFixture,
  type SeededUser,
} from "../test/management-fixture.js";

describe("metadata-only digital file uploads", () => {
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

  it("issues seller-scoped file metadata without a storage upload URL", async () => {
    const ticket = await request(app)
      .post("/api/seller/uploads/sign")
      .set(auth(sellerToken))
      .send({ fileName: "kit.zip", mimeType: "application/zip", sizeBytes: bytes.length })
      .expect(200);

    uploadedKey = ticket.body.data.fileKey as string;
    expect(uploadedKey).toContain(`sellers/${seller.id.toHexString()}/`);
    expect(ticket.body.data.uploadUrl).toBeNull();
  });

  it("shows a delivery message only to paid owners", async () => {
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
    expect(ticket.body.data.url).toBeNull();
    expect(ticket.body.data.message).toContain("currently unavailable for download");

    const downloadUrl = await getStorage().signer.signGet(uploadedKey, 300, {
      buyerId: buyer.id.toHexString(),
      productId,
    });
    const token = new URL(downloadUrl).searchParams.get("token");
    expect(token).not.toBeNull();
    await db.collection("users").updateOne({ _id: buyer.id }, { $set: { status: "suspended" } });
    const blockedDownload = await request(app)
      .get(`/api/storage/download?token=${encodeURIComponent(token ?? "")}`)
      .expect(403);
    expect(blockedDownload.body.error.message).toContain("account is blocked");
    await db.collection("users").updateOne({ _id: buyer.id }, { $set: { status: "active" } });
  });
});
