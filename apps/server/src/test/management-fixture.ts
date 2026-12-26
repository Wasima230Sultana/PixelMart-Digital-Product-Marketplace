import { createServer } from "node:net";
import type { Express } from "express";
import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import type { Role, UserStatus } from "@pixelmart/shared";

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

export interface SeededUser {
  id: ObjectId;
  authUserId: string;
  email: string;
  role: Role;
}

export interface FixtureOptions {
  nodeEnv?: "test" | "development" | "production";
  storageProvider?: "local" | "r2";
  localDir?: string;
  publicApiUrl?: string;
  stripeSuccessUrl?: string;
}

export interface ManagementFixture {
  app: Express;
  db: Db;
  mongod: MongoMemoryServer;
  localDir?: string;
  close: () => Promise<void>;
  tokenFor: (authUserId: string) => Promise<string>;
  seedUser: (input: {
    authUserId: string;
    email: string;
    role: Role;
    status?: UserStatus;
    displayName?: string;
    storeName?: string;
  }) => Promise<SeededUser>;
}

/**
 * Shared in-memory setup for the management suites. Config is set before the
 * first dynamic import because env/auth instances are cached at module load.
 */
export async function createManagementFixture(
  options: FixtureOptions = {},
): Promise<ManagementFixture> {
  const port = await freePort();
  const mongod = await MongoMemoryServer.create();

  process.env.NODE_ENV = options.nodeEnv ?? "test";
  process.env.MONGODB_URI = mongod.getUri();
  process.env.MONGODB_DB = `pixelmart_management_${Date.now()}`;
  process.env.BETTER_AUTH_URL = `http://127.0.0.1:${port}`;
  process.env.APP_URL = "http://localhost:3000";
  process.env.CORS_ORIGIN = "http://localhost:3000";
  process.env.BETTER_AUTH_SECRET = "test-only-secret-at-least-32-characters";
  process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  process.env.R2_ACCOUNT_ID = "test-account";
  process.env.R2_ACCESS_KEY_ID = "test-access-key";
  process.env.R2_SECRET_ACCESS_KEY = "test-secret-key";
  process.env.R2_BUCKET_NAME = "test-private-bucket";
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_pixelmart_unit_test";
  process.env.STRIPE_SECRET_KEY = "sk_test_pixelmart_unit_test";
  process.env.STRIPE_SUCCESS_URL =
    options.stripeSuccessUrl ??
    "http://localhost:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}";
  process.env.STRIPE_CANCEL_URL = "http://localhost:3000/checkout/cancel";
  process.env.STRIPE_FAILED_URL = "http://localhost:3000/checkout/failed";
  if (options.storageProvider) process.env.STORAGE_PROVIDER = options.storageProvider;
  else delete process.env.STORAGE_PROVIDER;
  if (options.localDir) process.env.LOCAL_STORAGE_DIR = options.localDir;
  else delete process.env.LOCAL_STORAGE_DIR;
  if (options.publicApiUrl) process.env.PUBLIC_API_URL = options.publicApiUrl;
  else delete process.env.PUBLIC_API_URL;

  const mongo = await import("../lib/mongo.js");
  await mongo.connectMongo();
  const db = mongo.getDb();
  const { createIndexes } = await import("../db/collections.js");
  await createIndexes();
  const { createApp } = await import("../express-app.js");
  const app = createApp();
  const server = app.listen(port, "127.0.0.1");

  const { getAuth } = await import("../auth/auth.js");
  const signJwt = getAuth().api.signJWT as (input: {
    body: { payload: Record<string, unknown> };
  }) => Promise<{ token: string }>;

  const seedUser: ManagementFixture["seedUser"] = async (input) => {
    const id = new ObjectId();
    const now = new Date();
    await db.collection("users").insertOne({
      _id: id,
      authUserId: input.authUserId,
      email: input.email,
      displayName: input.displayName ?? input.email,
      role: input.role,
      status: input.status ?? "active",
      ...(input.storeName
        ? { sellerProfile: { storeName: input.storeName, contactEmail: input.email } }
        : {}),
      createdAt: now,
      updatedAt: now,
    });
    return {
      id,
      authUserId: input.authUserId,
      email: input.email,
      role: input.role,
    };
  };

  return {
    app,
    db,
    mongod,
    localDir: options.localDir,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await mongo.closeMongo();
      await mongod.stop();
    },
    tokenFor: async (authUserId) => {
      const result = await signJwt({ body: { payload: { sub: authUserId } } });
      return result.token;
    },
    seedUser,
  };
}
