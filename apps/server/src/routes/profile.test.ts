import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createManagementFixture, type ManagementFixture } from "../test/management-fixture.js";

describe("buyer profile fields", () => {
  let fixture: ManagementFixture;
  let app: Express;
  let db: Db;
  let buyerId: ObjectId;
  let authUserId: string;
  let buyerToken: string;

  beforeAll(async () => {
    fixture = await createManagementFixture();
    app = fixture.app;
    db = fixture.db;
    authUserId = new ObjectId().toHexString();
    const buyer = await fixture.seedUser({
      authUserId,
      email: "profile-buyer@pixelmart.test",
      role: "buyer",
      displayName: "Buyer",
    });
    buyerId = buyer.id;
    buyerToken = await fixture.tokenFor(authUserId);
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  it("lets the buyer update phone and bio without changing role or account status", async () => {
    const updated = await request(app)
      .patch("/api/me")
      .set({ Authorization: `Bearer ${buyerToken}` })
      .send({
        displayName: "Updated Buyer",
        phone: "+1 555 0100",
        bio: "I collect useful digital design resources.",
      })
      .expect(200);

    expect(updated.body.data).toMatchObject({
      displayName: "Updated Buyer",
      phone: "+1 555 0100",
      bio: "I collect useful digital design resources.",
      role: "buyer",
      status: "active",
    });

    const getProfile = await request(app)
      .get("/api/me")
      .set({ Authorization: `Bearer ${buyerToken}` })
      .expect(200);
    expect(getProfile.body.data).toMatchObject({
      phone: "+1 555 0100",
      bio: "I collect useful digital design resources.",
    });

    await request(app)
      .patch("/api/me")
      .set({ Authorization: `Bearer ${buyerToken}` })
      .send({ role: "admin", status: "suspended" })
      .expect(400);

    const stored = await db.collection("users").findOne({ _id: buyerId });
    expect(stored).toMatchObject({ role: "buyer", status: "active" });
  });
});
