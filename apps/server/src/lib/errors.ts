import { ERROR_CODES, type ErrorCode } from "@pixelmart/shared";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    code: ErrorCode | string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (
  message: string,
  details?: unknown,
): AppError =>
  new AppError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
export const unauthorized = (message = "Authentication required"): AppError =>
  new AppError(401, ERROR_CODES.UNAUTHORIZED, message);
export const forbidden = (message = "You cannot perform this action"): AppError =>
  new AppError(403, ERROR_CODES.FORBIDDEN, message);
export const notFound = (message = "Resource not found"): AppError =>
  new AppError(404, ERROR_CODES.NOT_FOUND, message);
export const conflict = (message: string, code?: ErrorCode): AppError =>
  new AppError(409, code ?? ERROR_CODES.CONFLICT, message);

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}

function isMongoDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

/** Map any thrown value to a safe, consistent HTTP error response. */
export function toErrorEnvelope(
  error: unknown,
  requestId: string,
): { status: number; body: ErrorEnvelope } {
  if (error instanceof ZodError) {
    return {
      status: 400,
      body: {
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "Request validation failed",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
          requestId,
        },
      },
    };
  }

  if (error instanceof AppError) {
    const body: ErrorEnvelope["error"] = {
      code: error.code,
      message: error.message,
      requestId,
    };
    if (error.details !== undefined) body.details = error.details;
    return { status: error.statusCode, body: { error: body } };
  }

  if (isMongoDuplicateKey(error)) {
    return {
      status: 409,
      body: {
        error: {
          code: ERROR_CODES.CONFLICT,
          message: "A resource with these values already exists",
          requestId,
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: "An unexpected error occurred",
        requestId,
      },
    },
  };
}
