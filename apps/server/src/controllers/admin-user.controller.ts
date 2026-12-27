import type { Request, Response } from "express";
import { adminUserRoleSchema, adminUserStatusSchema } from "@pixelmart/shared";
import { currentUser, param, parseBody } from "./shared.js";
import { changeUserRole, changeUserStatus } from "../services/user-management.service.js";

export async function updateRole(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const input = parseBody(adminUserRoleSchema, req.body);
  res.json({ data: await changeUserRole(admin.userId, param(req, "id"), input.role) });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const input = parseBody(adminUserStatusSchema, req.body);
  res.json({
    data: await changeUserStatus(admin.userId, param(req, "id"), input.status),
  });
}
