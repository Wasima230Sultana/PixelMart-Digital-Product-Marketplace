import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // Shared package ships TypeScript source; let Next transpile the workspace package.
  transpilePackages: ["@pixelmart/shared"],
};

export default config;
