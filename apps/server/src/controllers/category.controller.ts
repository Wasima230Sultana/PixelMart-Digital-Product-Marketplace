import type { Request, Response } from "express";
import { categoryCreateSchema, categoryUpdateSchema } from "@pixelmart/shared";
import {
  activateCategory,
  createCategory,
  deactivateCategory,
  listCategoriesForAdmin,
  updateCategory,
} from "../services/category.service.js";
import { currentUser, param, parseBody } from "./shared.js";

export async function list(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  res.json({ data: await listCategoriesForAdmin(admin.userId) });
}

export async function create(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const data = parseBody(categoryCreateSchema, req.body);
  res.status(201).json({ data: await createCategory(admin.userId, data) });
}

export async function update(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const data = parseBody(categoryUpdateSchema, req.body);
  res.json({ data: await updateCategory(admin.userId, param(req, "id"), data) });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  res.json({ data: await deactivateCategory(admin.userId, param(req, "id")) });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  res.json({ data: await activateCategory(admin.userId, param(req, "id")) });
}
