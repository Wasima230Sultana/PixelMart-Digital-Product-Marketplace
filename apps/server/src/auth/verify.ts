import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from "jose";
import { ERROR_CODES, hasPermission, type Permission, type Role } from "@pixelmart/shared";
import { loadEnv, requireEnv } from "../config/env.js";
import type { UserDocument } from "../db/documents.js";
import { AppError, forbidden, unauthorized } from "../lib/errors.js";
import { usersRepository } from "../repositories/users.repository.js";
import { getAuth } from "./auth.js";

export interface AuthenticatedUser {
  authUserId: string;
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  role: Role;
  status: UserDocument["status"];
}

let remoteJwks: { url: string; value: ReturnType<typeof createRemoteJWKSet> } | undefined;

function getRemoteJwks() {
  const baseURL = requireEnv("BETTER_AUTH_URL", loadEnv());
  const url = `${baseURL}/api/auth/jwks`;
  // Rebuild if the configured origin changes (e.g. between test suites).
  if (!remoteJwks || remoteJwks.url !== url) {
    remoteJwks = {
      url,
      value: createRemoteJWKSet(new URL(url), {
        cacheMaxAge: 10 * 60 * 1000,
        cooldownDuration: 3 * 1000,
      }),
    };
  }
  return remoteJwks.value;
}

function bearerToken(req: Request): string | undefined {
  const value = req.headers.authorization;
  if (!value) return undefined;
  // Accept exactly one opaque token — no trailing whitespace or extra parts.
  const match = /^Bearer\s+(\S+)$/i.exec(value.trim());
  return match?.[1];
}

/** Convert Express headers to the Headers object Better Auth expects. */
export function toHeaders(req: Request): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const item of value) headers.append(name, item);
    } else if (value !== undefined) {
      headers.set(name, value);
    }
  }
  return headers;
}

async function authUserIdFromJwt(token: string): Promise<string> {
  const env = loadEnv();
  const issuer = requireEnv("BETTER_AUTH_URL", env);
  try {
    const { payload } = await jwtVerify(token, getRemoteJwks(), {
      algorithms: ["RS256"],
      issuer,
      audience: env.APP_URL,
      clockTolerance: 5,
    });
    if (!payload.sub) {
      throw new AppError(401, ERROR_CODES.INVALID_TOKEN, "Token has no subject");
    }
    return payload.sub;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof joseErrors.JWTExpired) {
      throw new AppError(401, ERROR_CODES.TOKEN_EXPIRED, "Authentication token has expired");
    }
    throw new AppError(401, ERROR_CODES.INVALID_TOKEN, "Invalid authentication token");
  }
}

async function authUserIdFromSession(req: Request): Promise<string | undefined> {
  const result = await getAuth().api.getSession({ headers: toHeaders(req) });
  return result?.session?.userId;
}

/**
 * Single authentication path used by every protected route.
 * A Bearer token is verified against JWKS; otherwise a Better Auth session
 * cookie is verified by Better Auth itself. A bad token never falls back to a
 * cookie — that would let a forged header bypass a valid session check.
 */
export async function authenticate(req: Request): Promise<AuthenticatedUser> {
  const token = bearerToken(req);
  let authUserId: string | undefined;

  if (token) {
    authUserId = await authUserIdFromJwt(token);
    req.authMethod = "jwt";
  } else {
    authUserId = await authUserIdFromSession(req);
    req.authMethod = "session";
  }

  if (!authUserId) throw unauthorized("Authentication required");

  // The role and status always come from the current database document,
  // never from a token claim or a client-supplied value.
  const user = await usersRepository.findByAuthUserId(authUserId);
  if (!user) throw unauthorized("Account not found");
  if (user.status !== "active") {
    throw new AppError(
      403,
      ERROR_CODES.ACCOUNT_BLOCKED,
      "This account is blocked. Contact support.",
    );
  }

  const userId = user._id?.toHexString();
  if (!userId) throw unauthorized("Account not found");

  return {
    authUserId,
    userId,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    bio: user.bio,
    role: user.role,
    status: user.status,
  };
}

/**
 * For public endpoints that only personalise output (e.g. `isOwned`).
 * An invalid or absent credential means "anonymous" here — protected
 * endpoints must still use the strict `verifyToken` path.
 */
export async function optionalAuthenticate(req: Request): Promise<AuthenticatedUser | undefined> {
  try {
    return await authenticate(req);
  } catch {
    return undefined;
  }
}

export function verifyToken(req: Request, _res: Response, next: NextFunction): void {
  authenticate(req)
    .then((user) => {
      req.user = user;
      next();
    })
    .catch(next);
}

/** Re-authenticates, then enforces exactly one role. */
export function verifyRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    verifyToken(req, res, (error?: unknown) => {
      if (error) return next(error);
      if (!req.user) return next(unauthorized());
      if (!roles.includes(req.user.role)) return next(forbidden());
      next();
    });
  };
}

export const verifyAdmin = verifyRole("admin");
export const verifySeller = verifyRole("seller");
export const verifyBuyer = verifyRole("buyer");

export function verifyPermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    verifyToken(req, res, (error?: unknown) => {
      if (error) return next(error);
      if (!req.user) return next(unauthorized());
      if (!hasPermission(req.user.role, permission)) return next(forbidden());
      next();
    });
  };
}
