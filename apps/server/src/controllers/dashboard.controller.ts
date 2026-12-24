import type { Request, Response } from "express";
import {
  dashboardOrderQuerySchema,
  dashboardOverviewQuerySchema,
  dashboardProductQuerySchema,
  dashboardReviewQuerySchema,
  dashboardUserQuerySchema,
} from "@pixelmart/shared";
import {
  getDashboardOrders,
  getDashboardOverview,
  getDashboardProducts,
  getDashboardReviews,
  getDashboardUsers,
  type DashboardActor,
} from "../services/dashboard.service.js";
import { currentUser, parseQuery } from "./shared.js";

function actor(req: Request): DashboardActor {
  const user = currentUser(req);
  return { userId: user.userId, role: user.role };
}

export async function overview(req: Request, res: Response): Promise<void> {
  const { range } = parseQuery(dashboardOverviewQuerySchema, req.query);
  res.json({ data: await getDashboardOverview(actor(req), range) });
}

export async function orders(req: Request, res: Response): Promise<void> {
  const query = parseQuery(dashboardOrderQuerySchema, req.query);
  res.json({ data: await getDashboardOrders(actor(req), query) });
}

export async function products(req: Request, res: Response): Promise<void> {
  const query = parseQuery(dashboardProductQuerySchema, req.query);
  res.json({ data: await getDashboardProducts(actor(req), query) });
}

export async function reviews(req: Request, res: Response): Promise<void> {
  const query = parseQuery(dashboardReviewQuerySchema, req.query);
  res.json({ data: await getDashboardReviews(actor(req), query) });
}

export async function users(req: Request, res: Response): Promise<void> {
  const query = parseQuery(dashboardUserQuerySchema, req.query);
  res.json({ data: await getDashboardUsers(actor(req), query) });
}
