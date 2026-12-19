import { ObjectId } from "mongodb";
import { ERROR_CODES } from "@pixelmart/shared";
import { AppError } from "./errors.js";

export function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid resource id",
    );
  }
  return new ObjectId(id);
}

export function toIdString(id: ObjectId | string): string {
  return typeof id === "string" ? id : id.toHexString();
}
