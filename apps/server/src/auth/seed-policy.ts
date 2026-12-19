import type { Role } from "@pixelmart/shared";

export type SeedAction = "create" | "noop" | "abort";

/**
 * Pure decision helper for the manual admin seed.
 *
 * - No existing account → create it through Better Auth.
 * - Existing admin → no-op (never touch its password).
 * - Existing non-admin → abort (never silently promote an account).
 */
export function decideSeedAction(existingRole: Role | undefined): SeedAction {
  if (existingRole === undefined) return "create";
  if (existingRole === "admin") return "noop";
  return "abort";
}
