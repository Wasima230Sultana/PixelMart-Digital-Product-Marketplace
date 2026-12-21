import { Router, type NextFunction, type Request, type Response } from "express";
import { ERROR_CODES, productQuerySchema } from "@pixelmart/shared";
import { verifyToken } from "../auth/verify.js";
import { currentUser, param } from "../controllers/shared.js";
import { AppError } from "../lib/errors.js";
import { issueDownloadTicket } from "../services/download.service.js";
import {
  getHighlights,
  getProductBySlug,
  listCategories,
  listCreators,
  listProducts,
  listRecentReviews,
} from "../services/catalog.service.js";

export const publicRouter = Router();

const asyncRoute =
  (handler: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res).catch(next);
  };

// Order matters: literal paths before the `:slug` parameter.
publicRouter.get(
  "/products/:id/download",
  verifyToken,
  asyncRoute(async (req, res) => {
    const user = currentUser(req);
    res.json({ data: await issueDownloadTicket(user.userId, param(req, "id")) });
  }),
);

publicRouter.get(
  "/categories",
  asyncRoute(async (_req, res) => {
    res.json({ data: await listCategories() });
  }),
);

publicRouter.get(
  "/products/highlights",
  asyncRoute(async (_req, res) => {
    res.json({ data: await getHighlights() });
  }),
);

publicRouter.get(
  "/products",
  asyncRoute(async (req, res) => {
    const parsed = productQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Request validation failed",
        parsed.error.issues,
      );
    }
    res.json({ data: await listProducts(parsed.data) });
  }),
);

publicRouter.get(
  "/products/:slug",
  asyncRoute(async (req, res) => {
    const value = req.params.slug;
    const slug = Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
    res.json({ data: await getProductBySlug(slug, req) });
  }),
);

publicRouter.get(
  "/creators",
  asyncRoute(async (_req, res) => {
    res.json({ data: await listCreators(6) });
  }),
);

publicRouter.get(
  "/reviews",
  asyncRoute(async (_req, res) => {
    res.json({ data: await listRecentReviews(6) });
  }),
);
