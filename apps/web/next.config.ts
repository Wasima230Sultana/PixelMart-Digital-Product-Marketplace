import type { NextConfig } from "next";

const API_UPSTREAM_URL = (process.env.API_UPSTREAM_URL ?? "http://localhost:4000").replace(
  /\/+$/,
  "",
);

const config: NextConfig = {
  reactStrictMode: true,
  // Shared package ships TypeScript source; let Next transpile the workspace package.
  transpilePackages: ["@pixelmart/shared"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_UPSTREAM_URL}/api/:path*`,
      },
      {
        source: "/health",
        destination: `${API_UPSTREAM_URL}/health`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default config;
