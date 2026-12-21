import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "@pixelmart/shared";
import { AppError } from "../lib/errors.js";
import { getStorage } from "../lib/storage.js";
import { createManagementFixture, type ManagementFixture } from "../test/management-fixture.js";

describe("storage provider selection", () => {
  let fixture: ManagementFixture;

  beforeAll(async () => {
    fixture = await createManagementFixture({
      nodeEnv: "production",
      storageProvider: "local",
    });
  }, 120_000);

  afterAll(async () => {
    await fixture.close();
  });

  it("refuses local storage outside development", () => {
    expect(() => getStorage()).toThrowError(AppError);
    try {
      getStorage();
    } catch (error) {
      expect((error as AppError).code).toBe(ERROR_CODES.CONFIG_MISSING);
    }
  });
});
