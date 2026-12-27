import type { Request, Response } from "express";
import { reviewCreateSchema, reviewUpdateSchema } from "@pixelmart/shared";
import { currentUser, param, parseBody } from "./shared.js";
import { createReview, deleteReview, updateReview } from "../services/review.service.js";

export async function create(req: Request, res: Response): Promise<void> {
  const buyer = currentUser(req);
  const input = parseBody(reviewCreateSchema, req.body);
  const review = await createReview(buyer.userId, input);
  res.status(201).json({ data: review });
}

export async function update(req: Request, res: Response): Promise<void> {
  const buyer = currentUser(req);
  const input = parseBody(reviewUpdateSchema, req.body);
  const review = await updateReview(buyer.userId, param(req, "id"), input);
  res.json({ data: review });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const buyer = currentUser(req);
  const result = await deleteReview(buyer.userId, param(req, "id"));
  res.json({ data: result });
}
