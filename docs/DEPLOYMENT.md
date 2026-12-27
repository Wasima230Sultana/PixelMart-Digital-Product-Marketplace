# Deployment — PixelMart

**No Stripe webhook is required** — payments are verified on the success return by calling the Stripe API from Express. The browser only calls the **web origin** (`/api/*`), which Next.js proxies server-side to Express so login cookies stay first-party on mobile browsers. Digital file upload/download is metadata-only until persistent private storage is configured.

## Environments

| Env        | Purpose         | Data                                                                 |
| ---------- | --------------- | -------------------------------------------------------------------- |
| Local      | Development     | Local MongoDB, Stripe test keys, local private `.storage` folder     |
| Staging    | Integration/E2E | Separate MongoDB, Stripe test mode, separate private volume          |
| Production | Live            | Managed MongoDB, Stripe live keys, persistent private volume, Gemini |

Never share credentials across environments. Copy `.env.example` to `.env` and fill real values; `.env` is git-ignored.

## Build & run locally (beginner-friendly)

```bash
npm install                  # 1. install every workspace at once
npm run verify               # 2. typecheck + lint + format check + tests
npm run build                # 3. production build of the Next.js client
npm run dev:server           # 4. API at http://localhost:4000 (terminal 1)
npm run dev:web              # 5. site at http://localhost:3000 (terminal 2)
npm run seed:admin           # 6. create the first admin ONCE, manually
```

`npm run dev:server` uses `tsx watch` so the API restarts on file changes. For a production-style run, use `npm run start --workspace apps/server` and `npm start --workspace apps/web` after `npm run build`.

## Production topology (same-origin cookies — works on mobile)

- **Web:** Next.js production build (`npm run build --workspace apps/web`, then `npm start --workspace apps/web`). `next.config.ts` rewrites `/api/:path*` and `/health` to `API_UPSTREAM_URL`. All browser requests (including `/api/auth/*`, Google OAuth callback and `/api/auth/jwks`) go to the **web origin**, so the Better Auth session cookie is **first-party** (`SameSite=Lax; Secure`) and works in iOS Safari and Chrome Android.
- **API:** Express server (`npm run start --workspace apps/server`), reachable by the Next.js proxy at `API_UPSTREAM_URL`. It creates MongoDB indexes on startup and runs `assertProductionConfig()` before accepting traffic.
- **Origins:** set `APP_URL` and `BETTER_AUTH_URL` to the **same web origin** (e.g. `https://pixelmart.vercel.app`). `BETTER_AUTH_URL` is the JWT issuer and public auth base URL; `APP_URL` is the JWT audience. Keep `COOKIE_CROSS_SITE=false` — `SameSite=None` third-party cookies are blocked by mobile browsers.
- **Database:** managed MongoDB (e.g. Atlas) with backups. Six application collections plus Better Auth's own auth collections.
- **Files:** digital assets currently store metadata only; upload/download return no destination until persistent private storage is configured. Local-disk endpoints are disabled in production.
- **Payments:** Stripe Checkout, USD. No webhook endpoint is needed; `POST /api/orders/verify` retrieves the Checkout Session from Stripe using `STRIPE_SECRET_KEY` on the success return.
- **AI:** Gemini called only from Express using `GEMINI_API_KEY`; optional (grounded catalog fallback when unset).
- **Profile photos:** optional `IMGBB_API_KEY` on the server (public HTTPS URLs).

> Do **not** point the browser directly at a different API domain with `COOKIE_CROSS_SITE=true` — mobile browsers discard third-party cookies, so sign-in succeeds on the server but the session is lost on redirect. Always route `/api/*` through the web origin proxy.

## Deploy the API directly with Node.js (Railway / Render, local storage, no R2)

The Express API runs directly with Node.js via `tsx` (`npm run start --workspace apps/server`), listens on the platform-provided `PORT`, creates MongoDB indexes on startup, and validates production configuration with `assertProductionConfig()`. No Docker image is needed.

### Railway

1. **New Project → Deploy from GitHub repo** and select this repository.
2. **Settings → Build:**
   - Root Directory: repository root (so npm workspaces resolve)
   - Build Command: `npm ci`
   - Start Command: `npm run start --workspace apps/server`
3. Railway injects `PORT` automatically; set `Start Command: npm run start --workspace apps/server`.
4. **Variables:** add the backend variables from the table below, including `NODE_ENV=production`, `APP_URL` and `BETTER_AUTH_URL` = **your Vercel web origin** (`https://<web-domain>`), `COOKIE_CROSS_SITE=false`, and `CORS_ORIGIN=https://<web-domain>`.
5. Generate a public HTTPS domain for the API — this is the value of `API_UPSTREAM_URL` on Vercel (not used directly by the browser).
6. Run `npm run seed:admin` **once** with the same environment (Railway one-off job or a local shell targeting the same MongoDB).

### Render

1. **New → Web Service → Connect GitHub repository.**
2. **Root Directory:** repository root; **Runtime:** Node; **Build Command:** `npm ci`; **Start Command:** `npm run start --workspace apps/server`.
3. **Health Check Path:** `/health`. Render injects `PORT` automatically.
4. **Environment:** add the backend variables from the table below, with `APP_URL` and `BETTER_AUTH_URL` = **your Vercel web origin** (`https://<web-domain>`), `COOKIE_CROSS_SITE=false`, and `CORS_ORIGIN=https://<web-domain>`.
5. Generate the public HTTPS URL for the API — this is the value of `API_UPSTREAM_URL` on Vercel.
6. Run `npm run seed:admin` **once** with the same environment.

### Frontend on Vercel (same-origin `/api` proxy)

Create a Vercel project with **Root Directory `apps/web`**, install command `npm install --prefix ../..`, and build command `npm run build`. Set these **server-side** environment variables before building:

- `API_UPSTREAM_URL=https://<backend-domain>` — the Express API URL (used only by the Next.js rewrite; never sent to the browser).
- `NEXT_PUBLIC_GOOGLE_ENABLED=true|false` — public toggle for the Google button.

Set `APP_URL` and `BETTER_AUTH_URL` on the **backend** to your Vercel web origin (`https://<web-domain>`), `COOKIE_CROSS_SITE=false`, and add that origin to Google's Authorized redirect URIs as `https://<web-domain>/api/auth/callback/google`.

The browser calls `/api/*` on the Vercel origin; Next.js proxies those requests to `API_UPSTREAM_URL`. This makes the session cookie first-party — **do not set `COOKIE_CROSS_SITE=true`**, because mobile browsers block `SameSite=None` third-party cookies and sign-in will appear to succeed and then return to the login page.

### Local production-style check

```bash
cp .env.example .env      # fill in real values
npm install
npm run build
LOCAL_STORAGE_DIR=.storage npm run start --workspace apps/server
```

## Production environment variables

Server (secrets; set in the host's secret store, never in the frontend):

| Variable                                                       | Purpose                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV=production`                                          | Enables startup config assertions and secure defaults                                                                                       |
| `PORT`                                                         | API listen port (default `4000`)                                                                                                            |
| `APP_URL`                                                      | Public web origin; **must equal the JWT audience** (`aud`)                                                                                  |
| `BETTER_AUTH_URL`                                              | **Same web origin as `APP_URL`**; equals the JWT issuer (`iss`), OAuth callback base and public auth base URL (served via the `/api` proxy) |
| `API_UPSTREAM_URL` (web app)                                   | Server-only backend origin for the Next.js `/api/:path*` and `/health` rewrites (never exposed to the browser)                              |
| `PUBLIC_API_URL`                                               | Public origin used to build signed storage links (usually the web origin through the proxy)                                                 |
| `CORS_ORIGIN`                                                  | Comma-separated explicit web origins; wildcards are rejected with credentials                                                               |
| `COOKIE_CROSS_SITE`                                            | Keep `false`: session cookies are first-party through the `/api` proxy (`SameSite=Lax; Secure`)                                             |
| `MONGODB_URI`, `MONGODB_DB`                                    | MongoDB connection and database name                                                                                                        |
| `BETTER_AUTH_SECRET`                                           | Random ≥32-byte secret shared with Better Auth                                                                                              |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`      | Stripe live keys (no `STRIPE_WEBHOOK_SECRET`)                                                                                               |
| `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL`, `STRIPE_FAILED_URL` | Public return URLs on the web origin; the success URL must include Stripe's `{CHECKOUT_SESSION_ID}` placeholder                             |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                               | Optional AI key; default model `gemini-3.5-flash-lite`                                                                                      |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                     | Optional Google sign-in                                                                                                                     |
| `IMGBB_API_KEY`                                                | Optional public profile photo hosting (JPG/PNG/WebP ≤5 MB)                                                                                  |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`                  | Used **only** by manual `npm run seed:admin`                                                                                                |

Client (public only; `NEXT_PUBLIC_API_URL` is no longer used because the browser calls same-origin `/api/*`; `NEXT_PUBLIC_GOOGLE_ENABLED` toggles the Google button). No secret may use the `NEXT_PUBLIC_` prefix. HTTPS is required for all non-local public URLs.

## Reverse proxy checklist

- Route `https://your-domain.com/*` to Next.js; Next.js `rewrites()` proxies `/api/*` and `/health` to `API_UPSTREAM_URL`.
- Forward `Origin`, `X-Forwarded-For`, `X-Forwarded-Proto`, `Authorization`, `Cookie` and `Set-Cookie` headers (handled by Next.js rewrites).
- Keep `/health` reachable for liveness checks (also proxied by Next.js).
- Do **not** serve any private storage directory as static files.

## CI/CD

Suggested pipeline: `npm install` → `npm run verify` → `npm run build` → deploy web and server → run `npm run seed:admin` manually once on a fresh DB → smoke test `/health`, `/api/auth/jwks`, `/api/ai/chat`, and a direct GET on key web routes. DB indexes are created automatically on API startup; roll back by redeploying the previous image (DB changes are additive).

## Post-deploy verification (run against the real URLs)

```bash
curl https://your-domain.com/health
curl https://your-domain.com/api/auth/jwks
curl -X POST https://your-domain.com/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"What is PixelMart about?"}'
```

Then open the live site **on a phone (or mobile viewport)**, register a buyer, confirm you land on `/me` and stay signed in after a refresh, verify profile update, apply to sell, approve as admin, create/approve a product, check out with Stripe (test mode first), verify payment, check the download-unavailable status message, and check all three dashboards.

### Verification already performed in this repository

- `npm run typecheck`, `npm run lint`, `npm test` (97 tests) and `npm run build` pass. `npm run format:check` currently flags 22 files; run `npm run format` once to make `npm run verify` green.
- **External hosting was not deployed or verified from this environment.** Do not treat an external deployment as successful until the post-deploy commands and mobile sign-in check above pass against the real domain.
