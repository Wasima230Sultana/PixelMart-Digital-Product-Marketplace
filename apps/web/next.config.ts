import type { NextConfig } from "next";

/**
 * Same-origin API proxy.
 *
 * The browser only ever talks to the web origin (`/api/*`). Next.js forwards
 * those requests server-side to the Express API, so the session cookie is a
 * first-party cookie. This keeps sign-in working in mobile browsers
 * (iOS Safari / Chrome Android), which block third-party cookies used by
 * cross-domain API setups.
 *
 * `API_UPSTREAM_URL` is server-only (never exposed to the browser) and defaults
 * to the local Express dev server.
 */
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
