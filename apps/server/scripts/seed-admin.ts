/**
 * Manual, idempotent bootstrap for the initial admin.
 *
 *   npm run seed:admin
 *
 * Credentials come only from ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD env
 * variables. The account is created through Better Auth's supported server
 * API — never through a public endpoint. Existing admin passwords are never
 * touched, and an existing non-admin email is never silently promoted.
 */
import { adminSeedSchema } from "@pixelmart/shared";
import { getAuth } from "../src/auth/auth.js";
import { decideSeedAction } from "../src/auth/seed-policy.js";
import { loadEnv, requireEnv } from "../src/config/env.js";
import { logger } from "../src/lib/logger.js";
import { closeMongo, connectMongo } from "../src/lib/mongo.js";
import { usersRepository } from "../src/repositories/users.repository.js";

async function main(): Promise<void> {
  const env = loadEnv();
  const seed = adminSeedSchema.parse({
    ADMIN_NAME: requireEnv("ADMIN_NAME", env),
    ADMIN_EMAIL: requireEnv("ADMIN_EMAIL", env),
    ADMIN_PASSWORD: requireEnv("ADMIN_PASSWORD", env),
  });
  const email = seed.ADMIN_EMAIL.toLowerCase();

  await connectMongo();

  const existing = await usersRepository.findByEmail(email);
  const action = decideSeedAction(existing?.role);
  if (action === "noop") {
    logger.info({ email }, "Admin already exists — no changes made");
    return;
  }
  if (action === "abort") {
    throw new Error(
      "ADMIN_EMAIL already belongs to a non-admin account. Choose a different email; this script never promotes existing users.",
    );
  }

  const auth = getAuth();
  const created = await auth.api.signUpEmail({
    body: {
      name: seed.ADMIN_NAME,
      email,
      password: seed.ADMIN_PASSWORD,
    },
    headers: new Headers(),
  });

  const appUser =
    (await usersRepository.findByAuthUserId(created.user.id)) ??
    (await usersRepository.findByEmail(email));

  const id = appUser?._id?.toHexString();
  if (!appUser || !id) {
    throw new Error(
      "Better Auth user was created but the application user hook did not run. Fix the hook and re-run the seed.",
    );
  }

  await usersRepository.setRole(id, "admin");
  logger.info({ email, userId: id }, "Initial admin created successfully");
}

main()
  .catch((error: unknown) => {
    logger.fatal({ err: error }, "admin seed failed");
    process.exitCode = 1;
  })
  .finally(() => {
    void closeMongo();
  });
