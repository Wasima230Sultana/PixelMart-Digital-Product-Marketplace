import type { Request, Response } from "express";
import { uploadSignSchema } from "@pixelmart/shared";
import { issueUploadTicket } from "../services/upload.service.js";
import { currentUser, parseBody } from "./shared.js";

export async function signUpload(req: Request, res: Response): Promise<void> {
  const user = currentUser(req);
  const data = parseBody(uploadSignSchema, req.body);
  res.json({ data: await issueUploadTicket(user.userId, data) });
}
