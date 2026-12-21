import type { Request, Response } from "express";
import {
  applicationReviewSchema,
  sellerApplicationSchema,
  adminFilterSchema,
} from "@pixelmart/shared";
import {
  getMyApplication,
  listApplications,
  reviewApplication,
  submitApplication,
} from "../services/seller-application.service.js";
import { currentUser, param, parseBody, parseQuery } from "./shared.js";

export async function submitMyApplication(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const data = parseBody(sellerApplicationSchema, req.body);
  res.status(201).json({ data: await submitApplication(user.userId, data) });
}

export async function myApplication(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  res.json({ data: await getMyApplication(user.userId) });
}

export async function allApplications(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const query = parseQuery(adminFilterSchema, req.query);
  res.json({ data: await listApplications(admin.userId, query.status) });
}

export async function approveApplication(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const data = parseBody(applicationReviewSchema, req.body ?? {});
  res.json({
    data: await reviewApplication(admin.userId, param(req, "id"), "approve", data.reason),
  });
}

export async function rejectApplication(req: Request, res: Response): Promise<void> {
  const admin = currentUser(req);
  const data = parseBody(applicationReviewSchema, req.body ?? {});
  res.json({
    data: await reviewApplication(admin.userId, param(req, "id"), "reject", data.reason),
  });
}
