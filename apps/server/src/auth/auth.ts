import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { logger } from "../lib/logger.js";
import { getDb } from "../lib/mongo.js";
import { requireEnv, loadEnv } from "../config/env.js";
import { usersRepository } from "../repositories/users.repository.js";

function buildAuth() {
  const env = loadEnv();
  const secret = requireEnv("BETTER_AUTH_SECRET", env);
  const baseURL = requireEnv("BETTER_AUTH_URL", env);

  return betterAuth({
    database: mongodbAdapter(getDb()),
    secret,
    baseURL,
    trustedOrigins: [env.APP_URL, env.CORS_ORIGIN],
    emailAndPassword: { enabled: true },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID as string,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      },
    },
    plugins: [
      jwt({
        // Match the documented RS256 allowlist (plugin default is EdDSA).
        jwks: {
          keyPairConfig: { alg: "RS256" },
          rotationInterval: 30 * 24 * 60 * 60,
          gracePeriod: 7 * 24 * 60 * 60,
        },
        jwt: {
          issuer: baseURL,
          audience: env.APP_URL,
          expiresIn: "15m",
        },
      }),
    ],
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
}

type AuthInstance = ReturnType<typeof buildAuth>;

let instance: AuthInstance | undefined;

/**
 * Better Auth lives inside the Express app. It owns its own auth collections;
 * the application `users` collection is created via a database hook and is the
 * authoritative source of role and status.
 */
export function getAuth(): AuthInstance {
  if (!instance) instance = buildAuth();
  return instance;
}
