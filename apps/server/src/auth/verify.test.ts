import { createServer } from "node:net";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import type { ErrorRequestHandler, Express, RequestHandler } from "express";
import express from "express";
import { decodeProtectedHeader } from "jose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "@pixelmart/shared";

/** Find a free port so the JWKS fetch in the verifier hits the real app. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });
}

function cookiesFrom(response: request.Response): string {
  const headers = response.headers["set-cookie"];
  const list = Array.isArray(headers) ? headers : headers ? [headers] : [];
  return list.map((value) => value.split(";")[0]).join("; ");
}

/** A tiny app that exercises the real role middleware end to end. */
function roleApp(
  verifyAdmin: RequestHandler,
  verifySeller: RequestHandler,
  verifyBuyer: RequestHandler,
  errorHandler: ErrorRequestHandler,
): Express {
  const app = express();
  const ok = (_req: express.Request, res: express.Response): void => {
    res.json({ data: { ok: true } });
  };
  app.get("/admin", verifyAdmin, ok);
  app.get("/seller", verifySeller, ok);
  app.get("/buyer", verifyBuyer, ok);
  app.use(errorHandler);
  return app;
}

describe("authentication and RBAC security", () => {
  let mongod: MongoMemoryServer;
  let db: Db;
  let app: Express;
  let server: ReturnType<Express["listen"]>;
  let roles: Express;
  let closeMongo: () => Promise<void>;
  let signJwt: (input: {
    body: { payload: Record<string, unknown> };
  }) => Promise<{ token: string }>;

  let authUserId = "";
  let userId = "";
  let sessionCookie = "";
  let jwtToken = "";
  const email = "ada@example.com";
  const password = "correct-horse-battery";

  beforeAll(async () => {
    const port = await freePort();
    mongod = await MongoMemoryServer.create();

    // Set config BEFORE the first import that calls loadEnv() — the env and
    // auth instances are intentionally cached once at startup.
    process.env.NODE_ENV = "test";
    process.env.MONGODB_URI = mongod.getUri();
    process.env.MONGODB_DB = "pixelmart_test";
    process.env.BETTER_AUTH_URL = `http://127.0.0.1:${port}`;
    process.env.APP_URL = "http://localhost:3000";
    process.env.CORS_ORIGIN = "http://localhost:3000";
    process.env.BETTER_AUTH_SECRET = "test-only-secret-at-least-32-characters";
    // Deterministic OAuth provider config — no network call is made when the
    // authorization URL is built.
    process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";

    const mongo = await import("../lib/mongo.js");
    closeMongo = mongo.closeMongo;
    await mongo.connectMongo();
    db = mongo.getDb();

    const { createIndexes } = await import("../db/collections.js");
    await createIndexes();

    const { createApp } = await import("../express-app.js");
    app = createApp();
    server = app.listen(port, "127.0.0.1");

    const { getAuth } = await import("./auth.js");
    const auth = getAuth();
    signJwt = auth.api.signJWT as typeof signJwt;

    const verify = await import("./verify.js");
    const { errorHandler } = await import("../middleware/error-handler.js");
    roles = roleApp(verify.verifyAdmin, verify.verifySeller, verify.verifyBuyer, errorHandler);
  }, 120_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeMongo();
    await mongod.stop();
  });

  it("registers a buyer, rejects duplicate email, and keeps role out of client input", async () => {
    const created = await request(app)
      .post("/api/auth/sign-up/email")
      .send({ name: "Ada Buyer", email, password })
      .expect(200);

    expect(created.body.user.email).toBe(email);

    const user = await db.collection("users").findOne({ email });
    expect(user).toMatchObject({ role: "buyer", status: "active" });
    authUserId = user?.authUserId ?? "";
    userId = user?._id.toHexString() ?? "";
    expect(authUserId).not.toBe("");
    expect(userId).not.toBe("");

    // A public sign-up cannot escalate itself to admin.
    await request(app)
      .post("/api/auth/sign-up/email")
      .send({ name: "Root", email: "root@example.com", password, role: "admin" })
      .expect(200);
    const root = await db.collection("users").findOne({ email: "root@example.com" });
    expect(root?.role).toBe("buyer");

    // Duplicate registration is rejected by Better Auth.
    await request(app)
      .post("/api/auth/sign-up/email")
      .send({ name: "Ada", email, password })
      .expect(422); // Better Auth reports validation conflicts as 422
  });

  it("starts a Google OAuth flow with trusted callbacks", async () => {
    const response = await request(app)
      .post("/api/auth/sign-in/social")
      .send({
        provider: "google",
        callbackURL: "http://localhost:3000/me",
        errorCallbackURL: "http://localhost:3000/login",
      })
      .expect(200);

    expect(response.body.redirect).toBe(true);
    expect(response.body.url).toContain("accounts.google.com");
    expect(response.body.url).toContain("test-client-id");
    expect(response.body.url).toContain(
      encodeURIComponent(`${process.env.BETTER_AUTH_URL}/api/auth/callback/google`),
    );
  });

  it("logs in with a session cookie and returns the live profile", async () => {
    const signedIn = await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email, password })
      .expect(200);
    sessionCookie = cookiesFrom(signedIn);
    expect(sessionCookie).toContain("better-auth.session_token");

    const me = await request(app).get("/api/me").set("Cookie", sessionCookie).expect(200);
    expect(me.body.data).toMatchObject({
      email,
      displayName: "Ada Buyer",
      role: "buyer",
      status: "active",
      userId,
    });
  });

  it("issues an RS256 JWT via Better Auth and accepts it as a Bearer token", async () => {
    const tokenResponse = await request(app)
      .get("/api/auth/token")
      .set("Cookie", sessionCookie)
      .expect(200);
    jwtToken = tokenResponse.body.token;

    expect(jwtToken.split(".")).toHaveLength(3);
    expect(decodeProtectedHeader(jwtToken).alg).toBe("RS256");
    expect(decodeProtectedHeader(jwtToken).kid).toBeTruthy();

    const me = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${jwtToken}`)
      .expect(200);
    expect(me.body.data.role).toBe("buyer");
    expect(me.body.data.authUserId).toBe(authUserId);
  });

  it("rejects missing, malformed, tampered and alg-none tokens", async () => {
    const noToken = await request(app).get("/api/me").expect(401);
    expect(noToken.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);

    const badScheme = await request(app)
      .get("/api/me")
      .set("Authorization", `Basic ${jwtToken}`)
      .expect(401);
    expect(badScheme.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);

    const parts = jwtToken.split(".");
    const last = parts[2] ?? "";
    parts[2] = last.endsWith("A") ? `${last.slice(0, -1)}B` : `${last}A`;
    const tampered = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${parts.join(".")}`)
      .expect(401);
    expect(tampered.body.error.code).toBe(ERROR_CODES.INVALID_TOKEN);

    const encode = (value: object): string =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    const algNone = `${encode({ alg: "none", typ: "JWT" })}.${encode({
      sub: authUserId,
    })}.`;
    const none = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${algNone}`)
      .expect(401);
    expect(none.body.error.code).toBe(ERROR_CODES.INVALID_TOKEN);
  });

  it("rejects an expired JWT with TOKEN_EXPIRED", async () => {
    const expired = await signJwt({
      body: {
        payload: {
          sub: authUserId,
          exp: Math.floor(Date.now() / 1000) - 60,
        },
      },
    });
    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${expired.token}`)
      .expect(401);
    expect(response.body.error.code).toBe(ERROR_CODES.TOKEN_EXPIRED);
  });

  it("never trusts role claims in a token or role/status fields in a request body", async () => {
    const forged = await signJwt({
      body: {
        payload: { sub: authUserId, role: "admin", status: "suspended" },
      },
    });

    const me = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${forged.token}`)
      .expect(200);
    // The token said admin; MongoDB says buyer. MongoDB wins.
    expect(me.body.data.role).toBe("buyer");
    expect(me.body.data.status).toBe("active");

    await request(roles).get("/admin").set("Authorization", `Bearer ${forged.token}`).expect(403);
    await request(roles).get("/seller").set("Authorization", `Bearer ${forged.token}`).expect(403);
    await request(roles).get("/buyer").set("Authorization", `Bearer ${forged.token}`).expect(200);

    const escalation = await request(app)
      .patch("/api/me")
      .set("Cookie", sessionCookie)
      .send({ displayName: "Ada", role: "admin", status: "active" })
      .expect(400);
    expect(escalation.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const persisted = await db.collection("users").findOne({ authUserId });
    expect(persisted?.role).toBe("buyer");
    expect(persisted?.displayName).toBe("Ada Buyer");
  });

  it("blocks suspended accounts on both JWT and session paths", async () => {
    await db.collection("users").updateOne({ authUserId }, { $set: { status: "suspended" } });

    const byToken = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${jwtToken}`)
      .expect(403);
    expect(byToken.body.error.code).toBe(ERROR_CODES.ACCOUNT_BLOCKED);

    const byCookie = await request(app).get("/api/me").set("Cookie", sessionCookie).expect(403);
    expect(byCookie.body.error.code).toBe(ERROR_CODES.ACCOUNT_BLOCKED);

    await request(roles).get("/buyer").set("Authorization", `Bearer ${jwtToken}`).expect(403);

    await db.collection("users").updateOne({ authUserId }, { $set: { status: "active" } });
  });

  it("survives browser-style reloads: cookie persists and a fresh JWT works", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/sign-in/email").send({ email, password }).expect(200);

    // Each new request with the retained cookie is the API equivalent of a
    // full page reload — Better Auth re-validates the session every time.
    await agent.get("/api/me").expect(200);
    await agent.get("/api/me").expect(200);

    const refreshed = await agent.get("/api/auth/token").expect(200);
    expect(refreshed.body.token).toEqual(expect.any(String));

    await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${refreshed.body.token}`)
      .expect(200);
  });

  it("scopes profile data to the authenticated user (ownership)", async () => {
    // /api/me never accepts an id: the owner comes from the verified session.
    const otherId = new ObjectId().toHexString();
    const response = await request(app)
      .patch("/api/me")
      .set("Cookie", sessionCookie)
      .send({ displayName: "Owner only", userId: otherId })
      .expect(400);
    expect(response.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const owned = await request(app)
      .get("/api/me/owned-products")
      .set("Authorization", `Bearer ${jwtToken}`)
      .expect(200);
    expect(owned.body.data.productIds).toEqual([]);
  });

  it("updates displayName in both application and auth user records", async () => {
    const updated = await request(app)
      .patch("/api/me")
      .set("Cookie", sessionCookie)
      .send({
        displayName: "Updated Buyer Name",
        avatarUrl: "https://example.com/avatar.png",
      })
      .expect(200);
    expect(updated.body.data.displayName).toBe("Updated Buyer Name");
    expect(updated.body.data.avatarUrl).toBe("https://example.com/avatar.png");
    expect(updated.body.data.role).toBe("buyer");

    const appUser = await db.collection("users").findOne({ email });
    expect(appUser?.displayName).toBe("Updated Buyer Name");
    expect(appUser?.avatarUrl).toBe("https://example.com/avatar.png");
    const authUser = await db.collection("user").findOne({ email });
    expect(authUser?.name).toBe("Updated Buyer Name");
    expect(authUser?.image).toBe("https://example.com/avatar.png");
  });

  it("invalidates a session on sign-out and rejects an expired session", async () => {
    await request(app).post("/api/auth/sign-out").set("Cookie", sessionCookie).expect(200);

    const afterLogout = await request(app).get("/api/me").set("Cookie", sessionCookie).expect(401);
    expect(afterLogout.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);

    const signedIn = await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email, password })
      .expect(200);
    const freshCookie = cookiesFrom(signedIn);

    // Force the stored session to be expired, like a session past its TTL.
    // Better Auth stores session.userId as an ObjectId referencing its own user.
    await db
      .collection("session")
      .updateMany({ userId: new ObjectId(authUserId) }, { $set: { expiresAt: new Date(0) } });

    const expiredSession = await request(app).get("/api/me").set("Cookie", freshCookie).expect(401);
    expect(expiredSession.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
  });
});
