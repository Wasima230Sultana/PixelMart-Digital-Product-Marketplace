# Deployment — PixelMart

**No Cloudflare R2 account and no Stripe webhook are required.** Digital files live on a private persistent disk, and Stripe payments are verified on the success return by calling the Stripe API from Express.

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

## Production topology

- **Web:** Next.js production build (`npm run build --workspace apps/web`, then `npm start --workspace apps/web`). The browser calls `/api/*` on the web origin; Next.js rewrites those requests to Express.
- **API:** Express server (`npm run start --workspace apps/server`). It creates MongoDB indexes on startup and runs `assertProductionConfig()` before accepting traffic.
- **Database:** managed MongoDB (e.g. Atlas) with backups. Six application collections plus Better Auth's own auth collections.
- **Files:** a **private persistent volume** mounted at `LOCAL_STORAGE_DIR` (outside `apps/web/public`), shared by the API. `STORAGE_PROVIDER=local` is the default in every environment. No R2 bucket is needed. Signed 300-second HMAC URLs gate upload and download; downloads recheck the paid order.
- **Payments:** Stripe Checkout, USD. No webhook endpoint is needed; `POST /api/orders/verify` retrieves the Checkout Session from Stripe using `STRIPE_SECRET_KEY` on the success return.
- **AI:** Gemini called only from Express using `GEMINI_API_KEY`; optional (grounded catalog fallback when unset).
- **Images:** Cloudinary is optional for public product/category images.

> With local storage, **all API instances must share the same private volume**. Run **one** API instance attached to that volume (Railway Volume or Render Persistent Disk) unless you configure shared network storage. Do **not** run the API as a Vercel serverless function with local storage — serverless filesystems are ephemeral.

## Deploy the API directly with Node.js (Railway / Render, local storage, no R2)

The Express API runs directly with Node.js via `tsx` (`npm run start --workspace apps/server`), listens on the platform-provided `PORT`, creates MongoDB indexes on startup, and validates production configuration with `assertProductionConfig()`. No Docker image is needed.

### Railway

1. **New Project → Deploy from GitHub repo** and select this repository.
2. **Settings → Build:**
   - Root Directory: repository root (so npm workspaces resolve)
   - Build Command: `npm ci`
   - Start Command: `npm run start --workspace apps/server`
3. **Volumes → Add Volume:** mount at `/data` and set `LOCAL_STORAGE_DIR=/data/pixelmart-storage` (outside `apps/web/public`). Railway injects `PORT` automatically.
4. **Variables:** add the backend variables from the table below. Set `APP_URL`, `BETTER_AUTH_URL`, `PUBLIC_API_URL`, and `CORS_ORIGIN` to your Vercel web origin, and keep `COOKIE_CROSS_SITE=false`.
5. Generate a public HTTPS domain for the service.
6. Run `npm run seed:admin` **once** with the same environment (Railway one-off job or a local shell targeting the same MongoDB).

### Render

1. **New → Web Service → Connect GitHub repository.**
2. **Root Directory:** repository root; **Runtime:** Node; **Build Command:** `npm ci`; **Start Command:** `npm run start --workspace apps/server`.
3. **Health Check Path:** `/health`. Render injects `PORT` automatically.
4. **Persistent Disk:** attach a disk mounted at `/data` and set `LOCAL_STORAGE_DIR=/data/pixelmart-storage`.
5. **Environment:** add the backend variables from the table below. Set `APP_URL`, `BETTER_AUTH_URL`, `PUBLIC_API_URL`, and `CORS_ORIGIN` to your Vercel web origin, and keep `COOKIE_CROSS_SITE=false`.
6. Run `npm run seed:admin` **once** with the same environment.

### Frontend on Vercel

Create a Vercel project with **Root Directory `apps/web`**, install command `npm install --prefix ../..`, and build command `npm run build`. Set the server-side environment variable `API_UPSTREAM_URL=https://<backend-domain>` to the Express service's public origin. Do not set `NEXT_PUBLIC_API_URL`; browser requests stay on the website origin and Next.js forwards them to Express. Set the backend's `APP_URL`, `BETTER_AUTH_URL`, and `PUBLIC_API_URL` to the Vercel website origin, set `CORS_ORIGIN` to that same origin, and keep `COOKIE_CROSS_SITE=false`.

The Google OAuth redirect URI must be `https://<web-domain>/api/auth/callback/google`, because Better Auth is exposed through the website's same-origin proxy.

### Local production-style check

```bash
cp .env.example .env      # fill in real values
npm install
npm run build
LOCAL_STORAGE_DIR=.storage npm run start --workspace apps/server
```

## Production environment variables

Server (secrets; set in the host's secret store, never in the frontend):

| Variable                                                       | Purpose                                                                                             |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `NODE_ENV=production`                                          | Enables startup config assertions and secure defaults                                               |
| `PORT`                                                         | API listen port (default `4000`)                                                                    |
| `APP_URL`                                                      | Public web origin; **must equal the JWT audience** (`aud`)                                          |
| `BETTER_AUTH_URL`                                              | Public web origin used for Better Auth, OAuth callbacks, and the JWT issuer (`iss`)                 |
| `PUBLIC_API_URL`                                               | Public web origin used to build signed links that pass through the Next.js proxy                    |
| `CORS_ORIGIN`                                                  | Comma-separated explicit web origins; wildcards are rejected with credentials                       |
| `COOKIE_CROSS_SITE`                                            | Keep `false`; auth cookies are first-party through the same-origin proxy                             |
| `API_UPSTREAM_URL` (web app)                                   | Server-only Express API origin for Next.js `/api/:path*` and `/health` rewrites                      |
| `MONGODB_URI`, `MONGODB_DB`                                    | MongoDB connection and database name                                                                |
| `BETTER_AUTH_SECRET`                                           | Random ≥32-byte secret shared with Better Auth                                                      |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`      | Stripe live keys (no `STRIPE_WEBHOOK_SECRET`)                                                       |
| `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL`, `STRIPE_FAILED_URL` | Public return URLs on the web origin; the success URL must include Stripe's `{CHECKOUT_SESSION_ID}` placeholder |
| `STORAGE_PROVIDER=local`, `LOCAL_STORAGE_DIR`                  | Persistent private volume path (required in production)                                             |
| `SIGNED_URL_TTL_SECONDS`                                       | Signed download TTL (default `300`)                                                                 |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                               | Optional AI key; default model `gemini-3.5-flash-lite`                                              |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                     | Optional Google sign-in                                                                             |
| `CLOUDINARY_*`                                                 | Declared but not used by current implementation — do not set                                        |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`                  | Used **only** by manual `npm run seed:admin`                                                        |

Client (public only): `NEXT_PUBLIC_GOOGLE_ENABLED` toggles the Google button. `API_UPSTREAM_URL` is server-only and must point to the Express API. No secret may use the `NEXT_PUBLIC_` prefix. HTTPS is required for all non-local public URLs.

## Reverse proxy checklist

- Route the website domain to Next.js. Next.js rewrites `/api/:path*` and `/health` to `API_UPSTREAM_URL`.
- Forward `Origin`, `X-Forwarded-For`, `X-Forwarded-Proto`, `Authorization`, `Cookie`, and `Set-Cookie` through the rewrite.
- Do **not** serve `LOCAL_STORAGE_DIR` as static files.
- Keep `/health` reachable for liveness checks.

## CI/CD

Suggested pipeline: `npm install` → `npm run verify` → `npm run build` → deploy web and server → run `npm run seed:admin` manually once on a fresh DB → smoke test the web-origin `/health`, `/api/auth/jwks`, `/api/ai/chat`, and key web routes. DB indexes are created automatically on API startup; roll back by redeploying the previous image (DB changes are additive).

## Post-deploy verification (run against the real URLs)

```bash
curl https://your-domain.com/health
curl https://your-domain.com/api/auth/jwks
curl -X POST https://your-domain.com/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"What is PixelMart about?"}'
```

Then open the live site, register a buyer, verify `/me` profile update, apply to sell, approve as admin, upload a private file, create/approve a product, check out with Stripe (test mode first), verify payment, download the file, and check all three dashboards.

### Verification already performed in this repository

- `npm run verify` (typecheck, lint, format, 91 tests) and `npm run build` pass.
- A **local production-mode stack** (`NODE_ENV=production`, Next.js production build + Express production startup, private local volume, Stripe test mode, live Gemini) was started on ports 3100/4100 and verified: 56/56 route/API/CORS/auth/AI checks and 22/22 E2E checks (admin login → seller approval → private local upload → product approval → Stripe checkout → paid-order download → dashboards) passed.
- **External hosting was not deployed or verified from this environment.** Do not treat an external deployment as successful until the post-deploy commands above pass against the real domain.
