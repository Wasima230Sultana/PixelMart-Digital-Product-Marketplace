import type { Request, Response } from "express";
import { adminProductFilterSchema, productRejectSchema } from "@pixelmart/shared";
import {
  approveProduct,
  archiveProduct,
  deleteProduct,
  listProductsForAdmin,
  rejectProduct,
} from "../services/moderation.service.js";
import { currentUser, param, parseBody, parseQuery } from "./shared.js";

export async function list(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const query = parseQuery(adminProductFilterSchema, req.query);
  res.json({ data: await listProductsForAdmin(admin.userId, query.status) });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  res.json({ data: await approveProduct(admin.userId, param(req, "id")) });
}

export async function reject(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const data = parseBody(productRejectSchema, req.body);
  res.json({ data: await rejectProduct(admin.userId, param(req, "id"), data.reason) });
}

export async function archive(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  res.json({ data: await archiveProduct(admin.userId, param(req, "id")) });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  res.json({ data: await deleteProduct(admin.userId, param(req, "id")) });
}
