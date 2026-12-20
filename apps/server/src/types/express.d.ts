import type { AuthenticatedUser } from "../auth/verify.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by verifyToken after JWT/session verification and a live DB lookup. */
      user?: AuthenticatedUser;
      authMethod?: "jwt" | "session";
    }
  }
}

export {};
