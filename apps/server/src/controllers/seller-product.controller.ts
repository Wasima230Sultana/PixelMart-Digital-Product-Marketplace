import type { Request, Response } from "express";
import { productCreateSchema, productUpdateSchema } from "@pixelmart/shared";
import {
  archiveProduct,
  createProduct,
  getMyProduct,
  listMyProducts,
  submitProduct,
  updateProduct,
} from "../services/seller-product.service.js";
import { currentUser, param, parseBody } from "./shared.js";

export async function create(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const data = parseBody(productCreateSchema, req.body);
  res.status(201).json({ data: await createProduct(user.userId, data) });
}

export async function list(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await listMyProducts(user.userId) });
}

export async function get(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await getMyProduct(user.userId, param(req, "id")) });
}

export async function update(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const data = parseBody(productUpdateSchema, req.body);
  res.json({ data: await updateProduct(user.userId, param(req, "id"), data) });
}

export async function submit(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await submitProduct(user.userId, param(req, "id")) });
}

export async function archive(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await archiveProduct(user.userId, param(req, "id")) });
}
