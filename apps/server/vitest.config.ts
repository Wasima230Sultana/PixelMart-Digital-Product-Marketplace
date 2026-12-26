import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Each integration suite starts its own mongodb-memory-server instance;
    // run files sequentially so Windows does not exhaust process resources.
    fileParallelism: false,
    maxWorkers: 2,
  },
});
