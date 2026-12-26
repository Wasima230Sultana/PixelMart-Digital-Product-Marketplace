
import app from "./index.js";
import { loadEnv } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { closeMongo } from "./lib/mongo.js";

const env = loadEnv();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "PixelMart API listening");
});

const shutdown = (): void => {
  server.close(() => {
    void closeMongo().finally(() => process.exit(0));
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
