import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError, toErrorEnvelope } from "./errors.js";

describe("toErrorEnvelope", () => {
  it("maps Zod failures to field-level validation details", () => {
    const error = z.object({ name: z.string().min(1) }).safeParse({ name: "" });
    if (error.success) throw new Error("expected failure");
    const result = toErrorEnvelope(error.error, "req-1");
    expect(result.status).toBe(400);
    expect(result.body.error.code).toBe("VALIDATION_ERROR");
    expect(result.body.error.requestId).toBe("req-1");
  });

  it("preserves explicit application errors", () => {
    const result = toErrorEnvelope(new AppError(403, "FORBIDDEN", "No"), "req-2");
    expect(result.status).toBe(403);
    expect(result.body.error.message).toBe("No");
  });

  it("never leaks details of unexpected errors", () => {
    const result = toErrorEnvelope(new Error("secret stack trace"), "req-3");
    expect(result.status).toBe(500);
    expect(result.body.error.message).toBe("An unexpected error occurred");
    expect(JSON.stringify(result.body)).not.toContain("secret stack trace");
  });

  it("maps Mongo duplicate key errors to a conflict", () => {
    const duplicate = Object.assign(new Error("E11000"), { code: 11000 });
    const result = toErrorEnvelope(duplicate, "req-4");
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe("CONFLICT");
  });
});
