import { Router } from "express";
import { verifyBuyer } from "../auth/verify.js";
import {
  myApplication,
  submitMyApplication,
} from "../controllers/seller-application.controller.js";
import { asyncRoute } from "../lib/async-route.js";

/** Only a buyer can apply; sellers/admins are rejected by the role guard. */
export const sellerApplicationsRouter = Router();
sellerApplicationsRouter.use(verifyBuyer);

sellerApplicationsRouter.post("/", asyncRoute(submitMyApplication));
sellerApplicationsRouter.get("/me", asyncRoute(myApplication));
