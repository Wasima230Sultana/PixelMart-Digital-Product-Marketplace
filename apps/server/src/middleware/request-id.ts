import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../lib/logger.js";

/** Signed storage links travel in the query string — never log the token. */
function safeUrl(url: string): string {
  const [path, query] = url.split("?");
  if (!query) return path ?? "";
  const params = new URLSearchParams(query);
  if (params.has("token")) params.set("token", "[redacted]");
  return `${path ?? ""}?${params.toString()}`;
}

export function requestId(req: Request, res: Response, next: NextFunction): void {
  const id = randomUUID();
  res.locals.requestId = id;
  res.setHeader("X-Request-Id", id);

  const startedAt = Date.now();
  res.on("finish", () => {
    logger.info(
      {
        method: req.method,
        path: safeUrl(req.originalUrl),
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
        requestId: id,
      },
      "request completed",
    );
  });

  next();
}
