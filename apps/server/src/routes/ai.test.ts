import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, type RecommendationsResponse } from "@pixelmart/shared";
import type { GeminiGateway } from "../lib/gemini.js";
import {
  createManagementFixture,
  type ManagementFixture,
  type SeededUser,
} from "../test/management-fixture.js";

describe("AI product recommendations", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let seller: SeededUser;
  let suspendedSeller: SeededUser;
  let categoryId: ObjectId;
  let p1: ObjectId;
  let p2: ObjectId;
  let p3: ObjectId;
  let p4: ObjectId;
  let draft: ObjectId;
  let hiddenBySuspended: ObjectId;
  let lastPrompt: string;
  let setGateway: typeof import("../lib/gemini.js").setGeminiGatewayForTests;

  beforeAll(async () => {
    fixture = await createManagementFixture();
    ({ setGeminiGatewayForTests: setGateway } = await import("../lib/gemini.js"));
    app = fixture.app;
    db = fixture.db;
    seller = await fixture.seedUser({
      authUserId: "ai-seller",
      email: "ai-seller@pixelmart.test",
      role: "seller",
      displayName: "AI Studio",
      storeName: "AI Studio",
    });
    suspendedSeller = await fixture.seedUser({
      authUserId: "ai-suspended",
      email: "ai-suspended@pixelmart.test",
      role: "seller",
      status: "suspended",
      storeName: "Suspended Studio",
    });

    categoryId = new ObjectId();
    await db.collection("categories").insertOne({
      _id: categoryId,
      name: "UI Kits",
      slug: "ui-kits",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    p1 = new ObjectId();
    p2 = new ObjectId();
    p3 = new ObjectId();
    p4 = new ObjectId();
    draft = new ObjectId();
    hiddenBySuspended = new ObjectId();
    const now = new Date();
    const product = (
      _id: ObjectId,
      owner: ObjectId,
      title: string,
      slug: string,
      salesCount: number,
      status: string,
    ) => ({
      _id,
      sellerId: owner,
      categoryId,
      title,
      slug,
      shortDescription: `${title} for creators`,
      description: title,
      price: 1500,
      currency: "USD",
      tags: ["design", "ui"],
      galleryImageUrls: [],
      digitalAsset: {
        fileKey: `sellers/${owner.toHexString()}/${slug}.zip`,
        fileName: `${slug}.zip`,
        mimeType: "application/zip",
        sizeBytes: 128,
      },
      status,
      averageRating: 4.5,
      reviewCount: 2,
      salesCount,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    await db
      .collection("products")
      .insertMany([
        product(p1, seller.id, "Dashboard Kit", "dashboard-kit", 10, "approved"),
        product(p2, seller.id, "Icon Library", "icon-library", 8, "approved"),
        product(p3, seller.id, "Wireframe Pack", "wireframe-pack", 5, "approved"),
        product(p4, seller.id, "Color Tokens", "color-tokens", 2, "approved"),
        product(draft, seller.id, "Unpublished Draft", "unpublished-draft", 999, "draft"),
        product(
          hiddenBySuspended,
          suspendedSeller.id,
          "Suspended Product",
          "suspended-product",
          1000,
          "approved",
        ),
      ]);
  }, 30_000);

  afterEach(() => {
    setGateway(undefined);
    vi.unstubAllGlobals();
  });
  afterAll(async () => {
    await fixture.close();
  });

  const fakeGateway = (suggest: GeminiGateway["suggest"]): GeminiGateway => ({
    async suggest(prompt: string) {
      lastPrompt = prompt;
      return suggest(prompt);
    },
  });

  const get = (path: string) => request(app).get(path);

  it("returns only real approved product IDs validated against MongoDB", async () => {
    setGateway(
      fakeGateway(async () => [
        { productId: p3.toHexString(), reason: "Great for wireframes\nfast" },
        { productId: new ObjectId().toHexString(), reason: "Hallucinated product" },
        { productId: draft.toHexString(), reason: "Draft product" },
        { productId: hiddenBySuspended.toHexString(), reason: "Suspended seller" },
        { productId: p3.toHexString(), reason: "Duplicate" },
        { productId: p2.toHexString(), reason: "Current product" },
        { productId: p1.toHexString(), reason: "Bestselling dashboard" },
      ]),
    );

    const res = await get(
      `/api/ai/recommendations?q=design%20dashboards&productId=${p2.toHexString()}&limit=3`,
    );
    expect(res.status).toBe(200);
    const data = res.body.data as RecommendationsResponse;
    expect(data.source).toBe("gemini");
    expect(data.items.map((item) => item.productId)).toEqual([p3.toHexString(), p1.toHexString()]);
    expect(data.items[0]?.reason).toBe("Great for wireframes fast");
    expect(data.items[0]?.product.title).toBe("Wireframe Pack");
    expect(data.items[0]?.product.id).toBe(p3.toHexString());
    expect(data.items[0]?.product.price).toBe(1500);
    expect(data.items[0]?.product.seller.storeName).toBe("AI Studio");

    // Gemini only sees public catalog data, never internal keys or secrets.
    expect(lastPrompt).toContain("design dashboards");
    expect(lastPrompt).toContain("Icon Library");
    expect(lastPrompt).toContain(p3.toHexString());
    expect(lastPrompt).not.toContain("Unpublished Draft");
    expect(lastPrompt).not.toContain("Suspended Product");
    expect(lastPrompt).not.toContain("fileKey");
    expect(lastPrompt).not.toContain("ai-seller@pixelmart.test");
    expect(res.body).not.toContain("GEMINI_API_KEY");
  });

  it("falls back to best-selling approved products when Gemini fails", async () => {
    setGateway(
      fakeGateway(async () => {
        throw new Error("provider timeout");
      }),
    );

    const res = await get("/api/ai/recommendations?limit=3");
    expect(res.status).toBe(200);
    const data = res.body.data as RecommendationsResponse;
    expect(data.source).toBe("fallback");
    expect(data.items.map((item) => item.productId)).toEqual([
      p1.toHexString(),
      p2.toHexString(),
      p3.toHexString(),
    ]);
    expect(data.items[0]?.reason).toContain("10 sales");
  });

  it("falls back when Gemini returns no valid product ids", async () => {
    setGateway(fakeGateway(async () => [{ productId: "not-a-real-id" }]));

    const res = await get("/api/ai/recommendations?limit=2");
    expect(res.status).toBe(200);
    expect(res.body.data.source).toBe("fallback");
    expect(res.body.data.items.map((i: { productId: string }) => i.productId)).toEqual([
      p1.toHexString(),
      p2.toHexString(),
    ]);
  });

  it("falls back cleanly when the live Gemini provider is unreachable", async () => {
    // Exercises the real gateway's error path without making a network call.
    vi.stubGlobal("fetch", async () => {
      throw new Error("network down");
    });
    const res = await get("/api/ai/recommendations");
    expect(res.status).toBe(200);
    expect(res.body.data.source).toBe("fallback");
    expect(res.body.data.items).toHaveLength(4);
    expect(JSON.stringify(res.body)).not.toContain("GEMINI_API_KEY");
  });

  it("validates query parameters", async () => {
    for (const path of [
      "/api/ai/recommendations?limit=99",
      "/api/ai/recommendations?productId=invalid",
      "/api/ai/recommendations?q=",
      "/api/ai/recommendations?userId=" + seller.id.toHexString(),
    ]) {
      const res = await get(path);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
  });

  it("returns an empty list when no approved products exist", async () => {
    await db.collection("products").deleteMany({});
    setGateway(fakeGateway(async () => [{ productId: p1.toHexString() }]));
    const res = await get("/api/ai/recommendations");
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ items: [], source: "fallback" });
  });
});
