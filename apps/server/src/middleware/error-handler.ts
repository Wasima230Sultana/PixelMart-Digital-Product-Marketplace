import type { ErrorRequestHandler } from "express";
import { ERROR_CODES } from "@pixelmart/shared";
import { toErrorEnvelope } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId =
    typeof res.locals.requestId === "string" ? res.locals.requestId : "unknown";
  const { status, body } = toErrorEnvelope(err, requestId);

  const logPayload = {
    err,
    requestId,
    path: req.originalUrl,
    method: req.method,
    status,
  };
  if (status >= 500) logger.error(logPayload, "unhandled request error");
  else logger.warn(logPayload, "request rejected");

  if (res.headersSent) return;
  res.status(status).json(body);
};

export function notFoundHandler(
  req: import("express").Request,
  res: import("express").Response,
): void {
  const requestId =
    typeof res.locals.requestId === "string" ? res.locals.requestId : "unknown";
  res.status(404).json({
    error: {
      code: ERROR_CODES.NOT_FOUND,
      message: "Endpoint not found",
      requestId,
    },
  });
}
