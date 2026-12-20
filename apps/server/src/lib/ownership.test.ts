import type { Request } from "express";
import { ObjectId } from "mongodb";
import { ERROR_CODES } from "@pixelmart/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/orders.repository.js", () => ({
  ordersRepository: { hasPaidOrder: vi.fn() },
}));

import { ordersRepository } from "../repositories/orders.repository.js";
import { assertBuyerOwnsProduct, assertOwnership, assertOwnershipOrAdmin } from "./ownership.js";
import { AppError } from "./errors.js";

const OWNER = "65b000000000000000000001";
const OTHER = "65b000000000000000000002";

function asRequest(userId?: string, role: "admin" | "seller" | "buyer" = "buyer") {
  return {
    user: userId ? { userId, role } : undefined,
  } as unknown as Request;
}

function errorCode(action: () => void): string | undefined {
  try {
    action();
  } catch (error) {
    return error instanceof AppError ? error.code : "UNKNOWN";
  }
  return undefined;
}

describe("ownership checks", () => {
  beforeEach(() => {
    vi.mocked(ordersRepository.hasPaidOrder).mockReset();
  });

  it("allows the owner and rejects a different user", () => {
    expect(() => assertOwnership(asRequest(OWNER), OWNER)).not.toThrow();
    expect(errorCode(() => assertOwnership(asRequest(OTHER), OWNER))).toBe(
      ERROR_CODES.OWNERSHIP_VIOLATION,
    );
    expect(errorCode(() => assertOwnership(asRequest(), OWNER))).toBe(ERROR_CODES.UNAUTHORIZED);
  });

  it("allows admin override only on explicit moderation checks", () => {
    expect(() => assertOwnershipOrAdmin(asRequest(OWNER, "admin"), OTHER)).not.toThrow();
    expect(errorCode(() => assertOwnershipOrAdmin(asRequest(OTHER, "seller"), OWNER))).toBe(
      ERROR_CODES.OWNERSHIP_VIOLATION,
    );
  });

  it("requires a paid order for downloads", async () => {
    await expect(
      assertBuyerOwnsProduct(asRequest(OWNER, "seller"), "product"),
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(ordersRepository.hasPaidOrder).mockResolvedValue({
      _id: new ObjectId(),
    } as never);
    await expect(assertBuyerOwnsProduct(asRequest(OWNER), "product")).resolves.toBeUndefined();

    vi.mocked(ordersRepository.hasPaidOrder).mockResolvedValue(null);
    await expect(assertBuyerOwnsProduct(asRequest(OWNER), "product")).rejects.toMatchObject({
      code: ERROR_CODES.OWNERSHIP_VIOLATION,
    });
  });
});
