import type { UpdateFilter } from "mongodb";

export type UpdatableField<T> = Exclude<keyof T, "_id">;

/**
 * Build a safe Mongo update: defined fields are set, explicitly named fields
 * are unset, and `updatedAt` is always refreshed. `undefined` is never
 * persisted by accident.
 */
export function buildUpdate<T extends object>(
  patch: Partial<T>,
  unset: readonly UpdatableField<T>[] = [],
): UpdateFilter<T> {
  const $set: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) $set[key] = value;
  }
  $set.updatedAt = new Date();

  const result: { $set: Record<string, unknown>; $unset?: Record<string, ""> } = { $set };
  if (unset.length > 0) {
    result.$unset = Object.fromEntries(unset.map((key) => [String(key), "" as const]));
  }
  return result as UpdateFilter<T>;
}
