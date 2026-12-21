import { randomBytes } from "node:crypto";

/** Readable, unique-per-insert slug. The suffix avoids collisions on equal titles. */
export function slugify(input: string): string {
  const base = input
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "product"}-${randomBytes(3).toString("hex")}`;
}
