import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe("dev-only demo seed", () => {
  let mongod: MongoMemoryServer;
  let uri: string;
  const script = resolve(process.cwd(), "scripts/seed-demo.ts");

  function run(env: NodeJS.ProcessEnv) {
    return spawnSync(process.execPath, ["--import", "tsx", script], {
      cwd: process.cwd(),
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_ENV: "development",
        APP_URL: "http://localhost:3000",
        BETTER_AUTH_URL: "http://localhost:4000",
        BETTER_AUTH_SECRET: "test-only-secret-at-least-32-characters",
        MONGODB_URI: uri,
        MONGODB_DB: "seed_demo_test",
        ...env,
      },
    });
  }

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  }, 120_000);

  afterAll(async () => {
    await mongod.stop();
  });

  it("seeds real demo data once and is idempotent", async () => {
    const first = run({});
    expect(first.status, first.stderr).toBe(0);

    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db("seed_demo_test");
    try {
      expect(await db.collection("categories").countDocuments()).toBe(3);
      expect(await db.collection("users").countDocuments()).toBe(5);
      expect(await db.collection("products").countDocuments()).toBe(8);
      expect(await db.collection("orders").countDocuments()).toBe(5);
      expect(await db.collection("reviews").countDocuments()).toBe(5);

      const kit = await db.collection("products").findOne({ slug: "nova-dashboard-kit" });
      expect(kit).toMatchObject({
        status: "approved",
        averageRating: 4.5,
        reviewCount: 2,
        salesCount: 2,
      });
    } finally {
      await client.close();
    }

    const second = run({});
    expect(second.status, second.stderr).toBe(0);

    const verify = new MongoClient(uri);
    await verify.connect();
    try {
      expect(await verify.db("seed_demo_test").collection("products").countDocuments()).toBe(8);
    } finally {
      await verify.close();
    }
  }, 120_000);

  it("refuses to run in production", () => {
    const result = run({ NODE_ENV: "production" });
    expect(result.status).toBe(1);
    // Pino writes to stdout; check both streams for the refusal message.
    expect(`${result.stdout}\n${result.stderr}`).toContain("refuses to run");
  }, 120_000);
});
