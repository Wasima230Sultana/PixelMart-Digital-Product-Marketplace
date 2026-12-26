import type { Request, Response, NextFunction } from "express";
import { Router } from "express";
import multer from "multer";
import { ERROR_CODES, updateMeSchema } from "@pixelmart/shared";

import { verifyBuyer, verifyToken } from "../auth/verify.js";
import { getDb } from "../lib/mongo.js";
import { AppError } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { loadEnv, requireEnv } from "../config/env.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { usersRepository } from "../repositories/users.repository.js";

export const meRouter = Router();

meRouter.use(verifyToken);

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});

interface ImgBBResponse {
  success?: boolean;
  data?: {
    url?: string;
    display_url?: string;
  };
  error?: {
    message?: string;
  };
}

async function syncBetterAuthProfile(
  authUserId: string,
  patch: { displayName?: string; avatarUrl?: string },
): Promise<void> {
  const authPatch: { name?: string; image?: string } = {};

  if (patch.displayName !== undefined) {
    authPatch.name = patch.displayName;
  }

  if (patch.avatarUrl !== undefined) {
    authPatch.image = patch.avatarUrl;
  }

  if (Object.keys(authPatch).length === 0) return;

  await getDb()
    .collection("user")
    .updateOne(
      { _id: toObjectId(authUserId) },
      { $set: authPatch },
    );
}

/**
 * Check the actual file signature instead of trusting
 * the MIME type supplied by the browser.
 */
function getImageType(buffer: Buffer): string | null {
  // JPEG
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  // PNG
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    return "image/png";
  }

  // WebP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

/**
 * Convert Multer errors into normal API errors.
 */
function handleAvatarUpload(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  avatarUpload.single("image")(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof Error && error.name === "MulterError") {
      next(
        new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          error.message,
        ),
      );
      return;
    }

    next(error);
  });
}

// Get current user profile.
meRouter.get("/", (req, res) => {
  const user = req.user;

  if (!user) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");
  }

  res.json({ data: user });
});

// Update display name.
meRouter.patch("/", async (req, res) => {
  const user = req.user;

  if (!user) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");
  }

  const parsed = updateMeSchema.safeParse(req.body);

  if (!parsed.success) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Request validation failed",
      parsed.error.issues,
    );
  }

  await syncBetterAuthProfile(user.authUserId, parsed.data);

  await usersRepository.updateProfile(user.userId, parsed.data);

  const updated = await usersRepository.findByAuthUserId(user.authUserId);

  res.json({
    data: {
      id: user.userId,
      email: updated?.email ?? user.email,
      displayName: updated?.displayName ?? user.displayName,
      avatarUrl: updated?.avatarUrl ?? user.avatarUrl,
      role: updated?.role ?? user.role,
      status: updated?.status ?? user.status,
    },
  });
});

// Upload and save profile photo.
meRouter.post("/avatar", handleAvatarUpload, async (req, res) => {
  const user = req.user;

  if (!user) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");
  }

  const file = req.file;

  if (!file) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please select an image to upload.",
    );
  }

  const actualType = getImageType(file.buffer);

  if (!actualType || actualType !== file.mimetype) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Only valid JPG, PNG, and WebP images are allowed.",
    );
  }

  const env = loadEnv();
  const apiKey = requireEnv("IMGBB_API_KEY", env);

  const uploadUrl = new URL("https://api.imgbb.com/1/upload");
  uploadUrl.searchParams.set("key", apiKey);

  const formData = new FormData();

  // ImgBB accepts a base64-encoded image.
  formData.append("image", file.buffer.toString("base64"));

  const response = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
    signal: AbortSignal.timeout(30_000),
  });

  const result = (await response.json().catch(() => null)) as
    | ImgBBResponse
    | null;

  const imageUrl = result?.data?.url ?? result?.data?.display_url;

  if (!response.ok || !result?.success || !imageUrl) {
    throw new AppError(
      502,
      ERROR_CODES.INTERNAL_ERROR,
      "Image hosting failed. Please try again.",
    );
  }

  // Only accept secure image URLs.
  let parsedImageUrl: URL;

  try {
    parsedImageUrl = new URL(imageUrl);
  } catch {
    throw new AppError(
      502,
      ERROR_CODES.INTERNAL_ERROR,
      "The image hosting service returned an invalid URL.",
    );
  }

  if (parsedImageUrl.protocol !== "https:") {
    throw new AppError(
      502,
      ERROR_CODES.INTERNAL_ERROR,
      "The image hosting service returned an insecure URL.",
    );
  }

  await usersRepository.updateProfile(user.userId, {
    avatarUrl: imageUrl,
  });
  await syncBetterAuthProfile(user.authUserId, {
    avatarUrl: imageUrl,
  });

  res.json({
    data: {
      avatarUrl: imageUrl,
    },
  });
});

// Get buyer's owned products.
meRouter.get("/owned-products", verifyBuyer, async (req, res) => {
  const user = req.user;

  if (!user) {
    throw new AppError(401, ERROR_CODES.UNAUTHORIZED, "Unauthorized");
  }

  const orders = await ordersRepository.findByBuyer(user.userId);
  const productIds = new Set<string>();

  for (const order of orders) {
    if (order.status !== "paid") continue;

    for (const item of order.items) {
      productIds.add(toIdString(item.productId));
    }
  }

  res.json({
    data: {
      productIds: [...productIds],
    },
  });
});