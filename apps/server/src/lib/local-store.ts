import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, resolve, sep } from "node:path";
import { ERROR_CODES } from "@pixelmart/shared";
import { loadEnv } from "../config/env.js";
import { AppError, notFound } from "./errors.js";

/** Keys are created by the server as `sellers/<id>/<uuid>-<name>`. */
const KEY_PATTERN = /^sellers\/[a-fA-F0-9]{24}\/[A-Za-z0-9._-]{1,120}$/;

/** Private root — deliberately outside `apps/web/public`. */
export function localStorageRoot(): string {
  return resolve(loadEnv().LOCAL_STORAGE_DIR ?? resolve(process.cwd(), ".storage"));
}

function resolveKey(key: string): string {
  if (!KEY_PATTERN.test(key)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid file key");
  }
  const root = localStorageRoot();
  const target = resolve(root, ...key.split("/"));
  if (!target.startsWith(root + sep)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid file key");
  }
  return target;
}

export function fileNameFromKey(key: string): string {
  return basename(key).replace(/^[a-fA-F0-9-]{36}-/, "") || "download";
}

/** `wx` prevents one ticket from overwriting another seller's object. */
export async function writeLocalFile(key: string, bytes: Buffer): Promise<void> {
  const target = resolveKey(key);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes, { flag: "wx" });
}

export async function readLocalFile(key: string): Promise<Buffer> {
  try {
    return await readFile(resolveKey(key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw notFound("File not found");
    throw error;
  }
}
