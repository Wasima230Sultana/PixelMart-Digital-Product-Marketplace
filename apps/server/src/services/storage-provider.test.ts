import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getStorage } from "../lib/storage.js";
import { createManagementFixture, type ManagementFixture } from "../test/management-fixture.js";

describe("storage provider selection (local default, no R2 required)", () => {
  let fixture: ManagementFixture;

  beforeAll(async () => {
    fixture = await createManagementFixture({
      nodeEnv: "production",
      storageProvider: "local",
      localDir: join(tmpdir(), `pixelmart-prod-storage-${Date.now()}`),
      publicApiUrl: "https://api.pixelmart.example",
    });
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  it("uses private local storage in production without R2 credentials", () => {
    const storage = getStorage();
    expect(storage.name).toBe("local");
  });

  it("emits signed API URLs on the configured public API origin", async () => {
    const url = await getStorage().signer.signGet(
      "sellers/000000000000000000000000/demo.zip",
      300,
      {
        buyerId: "000000000000000000000001",
        productId: "000000000000000000000002",
      },
    );
    expect(url.startsWith("https://api.pixelmart.example/api/storage/download?token=")).toBe(true);
  });
});
