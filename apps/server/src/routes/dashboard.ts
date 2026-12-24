import { Router } from "express";
import { verifyAdmin, verifyRole, verifyToken } from "../auth/verify.js";
import * as dashboardController from "../controllers/dashboard.controller.js";
import { asyncRoute } from "../lib/async-route.js";

/**
 * All dashboard APIs authenticate via JWKS/session and re-read the live user.
 * Route guards narrow roles; services additionally enforce ownership scopes.
 */
export const dashboardRouter = Router();
dashboardRouter.use(verifyToken);

dashboardRouter.get("/overview", asyncRoute(dashboardController.overview));
dashboardRouter.get("/orders", asyncRoute(dashboardController.orders));
dashboardRouter.get(
  "/products",
  verifyRole("seller", "admin"),
  asyncRoute(dashboardController.products),
);
dashboardRouter.get("/reviews", asyncRoute(dashboardController.reviews));
dashboardRouter.get("/users", verifyAdmin, asyncRoute(dashboardController.users));
