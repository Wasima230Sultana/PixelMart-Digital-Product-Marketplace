import { Router } from "express";
import { verifyBuyer } from "../auth/verify.js";
import * as reviewController from "../controllers/review.controller.js";
import { asyncRoute } from "../lib/async-route.js";

export const reviewsRouter = Router();

reviewsRouter.post("/", verifyBuyer, asyncRoute(reviewController.create));
reviewsRouter.patch("/:id", verifyBuyer, asyncRoute(reviewController.update));
reviewsRouter.delete("/:id", verifyBuyer, asyncRoute(reviewController.remove));
