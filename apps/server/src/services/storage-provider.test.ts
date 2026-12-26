
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { assertDigitalFileStorageEnabled, getStorage } from "../lib/storage.js";
describe("storage provider selection (local default, no R2 required)", () => {
  beforeAll(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STORAGE_PROVIDER", "local");
    vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-at-least-32-characters");
    vi.stubEnv("PUBLIC_API_URL", "https://api.pixelmart.example");
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });
it("disables digital-file storage operations in production", () => {
  expect(() => assertDigitalFileStorageEnabled()).toThrow(
    "Digital file storage is disabled in production",
  );
});

  it("uses private local storage without R2 credentials", () => {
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

    expect(
      url.startsWith(
        "https://api.pixelmart.example/api/storage/download?token=",
      ),
    ).toBe(true);
  });
});
