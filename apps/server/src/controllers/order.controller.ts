import type { Request, Response } from "express";
import { checkoutSchema, verifyPaymentSchema } from "@pixelmart/shared";
import {
  confirmPaymentByAdmin,
  getMyOrder,
  listMyOrders,
  startCheckout,
  verifyPayment,
} from "../services/order.service.js";
import { currentUser, param, parseBody } from "./shared.js";

export async function checkout(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const { productIds } = parseBody(checkoutSchema, req.body);
  res.json({ data: await startCheckout(user.userId, productIds) });
}

export async function verify(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const { sessionId } = parseBody(verifyPaymentSchema, req.body);
  res.json({ data: await verifyPayment(user.userId, sessionId) });
}

export async function list(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await listMyOrders(user.userId) });
}

export async function get(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await getMyOrder(user.userId, param(req, "id")) });
}

/** Admin-triggered payment verification — Stripe remains the source of truth. */
export async function confirmPayment(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await confirmPaymentByAdmin(param(req, "id"), user.userId) });
}
