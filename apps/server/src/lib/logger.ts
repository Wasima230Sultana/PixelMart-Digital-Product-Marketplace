import pino from "pino";
import { loadEnv } from "../config/env.js";

export const logger = pino({
  level: loadEnv().LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "ADMIN_PASSWORD",
      "STRIPE_SECRET_KEY",
      "BETTER_AUTH_SECRET",
      "GEMINI_API_KEY",
      "R2_SECRET_ACCESS_KEY",
      "CLOUDINARY_API_SECRET",
    ],
    censor: "[REDACTED]",
  },
});
