import { Router } from "express";
import { verifyBuyer, verifyToken } from "../auth/verify.js";
import { asyncRoute } from "../lib/async-route.js";
import * as orderController from "../controllers/order.controller.js";

export const ordersRouter = Router();

ordersRouter.post("/checkout", verifyBuyer, asyncRoute(orderController.checkout));
ordersRouter.post("/verify", verifyToken, asyncRoute(orderController.verify));
ordersRouter.get("/me", verifyToken, asyncRoute(orderController.list));
ordersRouter.get("/:id", verifyToken, asyncRoute(orderController.get));
