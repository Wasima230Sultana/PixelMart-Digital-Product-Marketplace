import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Each integration suite starts its own mongodb-memory-server instance;
    // cap parallel workers so Windows does not run out of process resources.
    maxWorkers: 2,
  },
});
