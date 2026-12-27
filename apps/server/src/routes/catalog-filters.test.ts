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

describe("public product filtering, sorting and pagination", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let seller: SeededUser;
  let uiKitId: ObjectId;
  let templateId: ObjectId;
  const ids: Record<string, ObjectId> = {};

  const product = (
    id: ObjectId,
    title: string,
    slug: string,
    overrides: Record<string, unknown> = {},
  ) => ({
    _id: id,
    sellerId: seller.id,
    categoryId: uiKitId,
    title,
    slug,
    shortDescription: `${title} for modern product teams.`,
    description: `${title} is a complete digital product with reusable components.`,
    price: 1000,
    currency: "USD",
    galleryImageUrls: [],
    tags: ["design"],
    digitalAsset: {
      fileKey: `sellers/${seller.id.toHexString()}/${slug}.zip`,
      fileName: `${slug}.zip`,
      mimeType: "application/zip",
      sizeBytes: 100,
    },
    status: "approved",
    averageRating: 0,
    reviewCount: 0,
    salesCount: 0,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  });

  beforeAll(async () => {
    fixture = await createManagementFixture();
    app = fixture.app;
    db = fixture.db;
    seller = await fixture.seedUser({
      authUserId: "filter-seller",
      email: "filter-seller@pixelmart.test",
      role: "seller",
      storeName: "Filter Studio",
    });
    uiKitId = new ObjectId();
    templateId = new ObjectId();
    const now = new Date();
    await db.collection("categories").insertMany([
      {
        _id: uiKitId,
        name: "UI Kits",
        slug: "ui-kits",
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: templateId,
        name: "Templates",
        slug: "templates",
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    ids.alpha = new ObjectId();
    ids.beta = new ObjectId();
    ids.gamma = new ObjectId();
    ids.delta = new ObjectId();
    ids.hidden = new ObjectId();

    await db.collection("products").insertMany([
      product(ids.alpha, "Alpha Dashboard", "alpha-dashboard", {
        price: 1000,
        averageRating: 4.8,
        reviewCount: 2,
        salesCount: 30,
        createdAt: new Date("2026-01-02T00:00:00Z"),
      }),
      product(ids.beta, "Beta Template", "beta-template", {
        categoryId: templateId,
        price: 2500,
        averageRating: 4.2,
        reviewCount: 1,
        salesCount: 10,
        digitalAsset: {
          fileKey: `sellers/${seller.id.toHexString()}/beta.pdf`,
          fileName: "beta.pdf",
          mimeType: "application/pdf",
          sizeBytes: 100,
        },
        createdAt: new Date("2026-01-03T00:00:00Z"),
      }),
      product(ids.gamma, "Gamma PDF Kit", "gamma-pdf-kit", {
        price: 1500,
        averageRating: 3,
        reviewCount: 5,
        salesCount: 50,
        digitalAsset: {
          fileKey: `sellers/${seller.id.toHexString()}/gamma.pdf`,
          fileName: "gamma.pdf",
          mimeType: "application/pdf",
          sizeBytes: 100,
        },
        createdAt: new Date("2026-01-04T00:00:00Z"),
      }),
      product(ids.delta, "Delta Archive", "delta-archive", {
        categoryId: templateId,
        price: 500,
        averageRating: 0,
        salesCount: 5,
        digitalAsset: {
          fileKey: `sellers/${seller.id.toHexString()}/delta.zip`,
          fileName: "delta.zip",
          mimeType: "application/x-zip-compressed",
          sizeBytes: 100,
        },
        createdAt: new Date("2026-01-05T00:00:00Z"),
      }),
      product(ids.hidden, "Hidden Draft", "hidden-draft", { status: "draft" }),
    ]);
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  const slugs = (response: request.Response): string[] =>
    (response.body.data.items as Array<{ slug: string }>).map((item) => item.slug);

  it("confirms the backend is connected at the root", async () => {
    const response = await request(app).get("/").expect(200);

    expect(response.text).toBe("Backend connected");
  });

  it("combines text, category, price, rating and file-type filters", async () => {
    const response = await request(app)
      .get(
        "/api/products?q=dashboard&category=ui-kits&minPrice=500&maxPrice=2000&minRating=4&fileType=zip",
      )
      .expect(200);

    expect(slugs(response)).toEqual(["alpha-dashboard"]);
    expect(response.body.data).toMatchObject({ total: 1, page: 1, totalPages: 1, limit: 12 });
    expect(response.body.data.items[0].fileType).toBe("zip");
  });

  it("filters by file type and minimum rating independently", async () => {
    const pdfs = await request(app).get("/api/products?fileType=pdf&sort=price_asc").expect(200);
    expect(slugs(pdfs)).toEqual(["gamma-pdf-kit", "beta-template"]);

    const rated = await request(app).get("/api/products?minRating=4").expect(200);
    expect(slugs(rated).sort()).toEqual(["alpha-dashboard", "beta-template"]);

    const zips = await request(app).get("/api/products?fileType=zip").expect(200);
    expect(slugs(zips).sort()).toEqual(["alpha-dashboard", "delta-archive"]);
  });

  it("supports every sort option", async () => {
    const expected: Record<string, string[]> = {
      price_asc: ["delta-archive", "alpha-dashboard", "gamma-pdf-kit", "beta-template"],
      price_desc: ["beta-template", "gamma-pdf-kit", "alpha-dashboard", "delta-archive"],
      rating: ["alpha-dashboard", "beta-template", "gamma-pdf-kit", "delta-archive"],
      bestseller: ["gamma-pdf-kit", "alpha-dashboard", "beta-template", "delta-archive"],
      newest: ["delta-archive", "gamma-pdf-kit", "beta-template", "alpha-dashboard"],
    };

    for (const [sort, slugsInOrder] of Object.entries(expected)) {
      const response = await request(app).get(`/api/products?sort=${sort}`).expect(200);
      expect(slugs(response), `sort=${sort}`).toEqual(slugsInOrder);
      expect(response.body.data.total).toBe(4);
    }
  });

  it("paginates with combined filters and reports accurate counts", async () => {
    const response = await request(app)
      .get("/api/products?category=templates&sort=price_asc&limit=1&page=2")
      .expect(200);

    expect(slugs(response)).toEqual(["beta-template"]);
    expect(response.body.data).toMatchObject({ total: 2, page: 2, limit: 1, totalPages: 2 });
  });

  it("returns validation errors for invalid filter values", async () => {
    for (const query of ["minRating=6", "fileType=exe", "sort=random", "page=0", "minPrice=-1"]) {
      const response = await request(app).get(`/api/products?${query}`).expect(400);
      expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
  });
});
