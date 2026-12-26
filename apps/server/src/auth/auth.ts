import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { logger } from "../lib/logger.js";
import { getDb } from "../lib/mongo.js";
import { corsOrigins, requireEnv, loadEnv } from "../config/env.js";
import { usersRepository } from "../repositories/users.repository.js";

function buildAuth() {
  const env = loadEnv();
  const secret = requireEnv("BETTER_AUTH_SECRET", env);
  const baseURL = requireEnv("BETTER_AUTH_URL", env);

  // Google sign-in is optional. Never register a provider with empty
  // credentials — that would produce confusing runtime errors (and could
  // expose an unusable button in the client).
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {};

  return betterAuth({
    database: mongodbAdapter(getDb()),
    secret,
    baseURL,
    trustedOrigins: [env.APP_URL, ...corsOrigins(env)],
    advanced: {
      // Resolve real client IPs behind a reverse proxy for auth rate limiting.
      ipAddress: {
        ipAddressHeaders: ["x-forwarded-for", "x-real-ip"],
      },
      ...(env.COOKIE_CROSS_SITE === "true"
        ? {
            defaultCookieAttributes: {
              sameSite: "none" as const,
              secure: true,
            },
          }
        : {}),
    },
    emailAndPassword: { enabled: true },
    socialProviders: google,
    plugins: [
      jwt({
        // The plugin defaults to EdDSA. Pin RS256 so the verifier can use a
        // strict, explicit algorithm allowlist.
        jwks: {
          keyPairConfig: { alg: "RS256" },
          rotationInterval: 30 * 24 * 60 * 60,
          gracePeriod: 7 * 24 * 60 * 60,
        },
        jwt: {
          issuer: baseURL,
          audience: env.APP_URL,
          // The JwtOptions field is `expirationTime` (not `expiresIn`).
          expirationTime: "15m",
          // Keep the token minimal: an id to look the user up with. Role and
          // status are deliberately absent — they are read from MongoDB on
          // every request, so a token can never carry a forged role.
          definePayload: (session) => ({ authUserId: session.user.id }),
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
