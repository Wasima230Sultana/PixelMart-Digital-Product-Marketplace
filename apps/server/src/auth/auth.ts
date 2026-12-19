import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { logger } from "../lib/logger.js";
import { getDb } from "../lib/mongo.js";
import { requireEnv, loadEnv } from "../config/env.js";
import { usersRepository } from "../repositories/users.repository.js";

type AuthInstance = ReturnType<typeof betterAuth>;

let instance: AuthInstance | undefined;

/**
 * Better Auth lives inside the Express app. It owns its own auth collections;
 * the application `users` collection is created via a database hook and is the
 * authoritative source of role and status.
 */
export function getAuth(): AuthInstance {
  if (instance) return instance;

  const env = loadEnv();
  const secret = requireEnv("BETTER_AUTH_SECRET", env);
  const baseURL = requireEnv("BETTER_AUTH_URL", env);

  instance = betterAuth({
    database: mongodbAdapter(getDb()),
    secret,
    baseURL,
    trustedOrigins: [env.APP_URL, env.CORS_ORIGIN],
    emailAndPassword: { enabled: true },
    plugins: [jwt()],
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const existing = await usersRepository.findByAuthUserId(user.id);
            if (existing) return; // idempotent hook
            await usersRepository.create({
              authUserId: user.id,
              email: user.email.toLowerCase(),
              displayName: user.name,
              role: "buyer",
              status: "active",
              createdAt: new Date(),
              updatedAt: new Date(),
            });
            logger.info(
              { userId: user.id },
              "Created application user for new auth user (role: buyer)",
            );
          },
        },
      },
    },
  });

  return instance;
}
