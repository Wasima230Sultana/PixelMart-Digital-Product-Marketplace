import type { Request, Response } from "express";
import { reviewCreateSchema } from "@pixelmart/shared";
import { currentUser, parseBody } from "./shared.js";
import { createReview } from "../services/review.service.js";

export async function create(req: Request, res: Response): Promise<void> {
  const buyer = currentUser(req);
  const input = parseBody(reviewCreateSchema, req.body);
  const review = await createReview(buyer.userId, input);
  res.status(201).json({ data: review });
}
