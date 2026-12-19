import { describe, expect, it } from "vitest";
import { decideSeedAction } from "./seed-policy.js";

describe("admin seed policy", () => {
  it("creates when no account exists", () => {
    expect(decideSeedAction(undefined)).toBe("create");
  });

  it("is idempotent for an existing admin — no password write", () => {
    expect(decideSeedAction("admin")).toBe("noop");
  });

  it("never silently promotes a buyer or seller", () => {
    expect(decideSeedAction("buyer")).toBe("abort");
    expect(decideSeedAction("seller")).toBe("abort");
  });
});
