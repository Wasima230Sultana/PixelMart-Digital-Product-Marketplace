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

- **Web:** Next.js production build (`npm run build --workspace apps/web`, then `npm start --workspace apps/web`).
- **API:** Express server (`npm run start --workspace apps/server`). It creates MongoDB indexes on startup and runs `assertProductionConfig()` before accepting traffic.
- **Database:** managed MongoDB (e.g. Atlas) with backups. Six application collections plus Better Auth's own auth collections.
- **Files:** a **private persistent volume** mounted at `LOCAL_STORAGE_DIR` (outside `apps/web/public`), shared by the API. `STORAGE_PROVIDER=local` is the default in every environment. No R2 bucket is needed. Signed 300-second HMAC URLs gate upload and download; downloads recheck the paid order.
- **Payments:** Stripe Checkout, USD. No webhook endpoint is needed; `POST /api/orders/verify` retrieves the Checkout Session from Stripe using `STRIPE_SECRET_KEY` on the success return.
- **AI:** Gemini called only from Express using `GEMINI_API_KEY`; optional (grounded catalog fallback when unset).
- **Images:** Cloudinary is optional for public product/category images.

> With local storage, **all API instances must share the same private volume** (e.g. NFS). Do not use separate local disks per instance. Run **one** API instance against the named volume in `docker-compose.yml` unless you configure shared storage.

## Deploy the API with Docker Compose (local storage, no R2)

`apps/server/Dockerfile` and `docker-compose.yml` at the repository root package the Express API with a **named persistent volume** mounted at `/data/pixelmart-storage` (outside the web app). The container runs as the non-root `node` user and exposes port `4000` with a `/health` check.

```bash
# 1. Copy the example env and fill in real production values (see table below)
cp .env.example .env

# 2. Build and start the API container
docker compose up -d --build

# 3. Create the first admin once (uses ADMIN_* from .env)
docker compose exec api npm run seed:admin

# 4. Verify
curl http://localhost:4000/health
docker compose logs -f api
```

`docker-compose.yml` maps `.env` into the container, forces `STORAGE_PROVIDER=local` and `LOCAL_STORAGE_DIR=/data/pixelmart-storage`, and validates required secrets on startup via `assertProductionConfig()`. It sets `COOKIE_CROSS_SITE=true` by default because the Vercel frontend and API are on different domains. Put a TLS reverse proxy (Caddy/Nginx/Cloudflare Tunnel) in front of port 4000 and forward `Host`, `Origin`, `X-Forwarded-For`, `X-Forwarded-Proto`, and cookies.

For the frontend, create a Vercel project with **Root Directory `apps/web`**, install command `npm install --prefix ../..`, build command `npm run build`, and `NEXT_PUBLIC_API_URL=https://api.your-domain.com` set **before** building. Do **not** create a Vercel serverless backend project with local storage — Vercel functions have no persistent writable disk.

## Production environment variables

Server (secrets; set in the host's secret store, never in the frontend):

| Variable                                                       | Purpose                                                                                             |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `NODE_ENV=production`                                          | Enables startup config assertions and secure defaults                                               |
| `PORT`                                                         | API listen port (default `4000`)                                                                    |
| `APP_URL`                                                      | Public web origin; **must equal the JWT audience** (`aud`)                                          |
| `BETTER_AUTH_URL`                                              | Public API origin; **must equal the JWT issuer** (`iss`) and serve `/api/auth/jwks`                 |
| `PUBLIC_API_URL`                                               | Browser-reachable API origin used to build signed storage links (usually same as `BETTER_AUTH_URL`) |
| `CORS_ORIGIN`                                                  | Comma-separated explicit web origins; wildcards are rejected with credentials                       |
| `COOKIE_CROSS_SITE`                                            | `true` when web and API are on different top-level domains (`SameSite=None; Secure`)                |
| `MONGODB_URI`, `MONGODB_DB`                                    | MongoDB connection and database name                                                                |
| `BETTER_AUTH_SECRET`                                           | Random ≥32-byte secret shared with Better Auth                                                      |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`      | Stripe live keys (no `STRIPE_WEBHOOK_SECRET`)                                                       |
| `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL`, `STRIPE_FAILED_URL` | Public return URLs on the web origin                                                                |
| `STORAGE_PROVIDER=local`, `LOCAL_STORAGE_DIR`                  | Persistent private volume path (required in production)                                             |
| `SIGNED_URL_TTL_SECONDS`                                       | Signed download TTL (default `300`)                                                                 |
| `GEMINI_API_KEY`, `GEMINI_MODEL`                               | Optional AI key; default model `gemini-3.5-flash-lite`                                              |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                     | Optional Google sign-in                                                                             |
| `CLOUDINARY_*`                                                 | Declared but not used by current implementation — do not set                                        |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`                  | Used **only** by manual `npm run seed:admin`                                                        |

Client (public only; `NEXT_PUBLIC_API_URL` is inlined at **build time** and must match `PUBLIC_API_URL`; `NEXT_PUBLIC_GOOGLE_ENABLED` toggles the Google button):

```bash
NEXT_PUBLIC_API_URL=https://api.your-domain.com npm run build --workspace apps/web
```

No secret may use the `NEXT_PUBLIC_` prefix. HTTPS is required for all non-local public URLs.

## Reverse proxy checklist

- Route `https://api.your-domain.com/*` to Express and `https://your-domain.com/*` to Next.js.
- Forward `Host`, `Origin`, `X-Forwarded-For`, `X-Forwarded-Proto`, and cookies.
- Do **not** serve `LOCAL_STORAGE_DIR` as static files.
- Keep `/health` reachable for liveness checks.

## CI/CD

Suggested pipeline: `npm install` → `npm run verify` → `npm run build` → deploy web and server → run `npm run seed:admin` manually once on a fresh DB → smoke test `/health`, `/api/auth/jwks`, `/api/ai/chat`, and a direct GET on key web routes. DB indexes are created automatically on API startup; roll back by redeploying the previous image (DB changes are additive).

## Post-deploy verification (run against the real URLs)

```bash
curl https://api.your-domain.com/health
curl https://api.your-domain.com/api/auth/jwks
curl -X POST https://api.your-domain.com/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"What is PixelMart about?"}'
curl -X OPTIONS https://api.your-domain.com/api/products \
  -H "Origin: https://your-domain.com" -H "Access-Control-Request-Method: GET" -i
```

Then open the live site, register a buyer, verify `/me` profile update, apply to sell, approve as admin, upload a private file, create/approve a product, check out with Stripe (test mode first), verify payment, download the file, and check all three dashboards.

### Verification already performed in this repository

- `npm run verify` (typecheck, lint, format, 91 tests) and `npm run build` pass.
- A **local production-mode stack** (`NODE_ENV=production`, Next.js production build + Express production startup, private local volume, Stripe test mode, live Gemini) was started on ports 3100/4100 and verified: 56/56 route/API/CORS/auth/AI checks and 22/22 E2E checks (admin login → seller approval → private local upload → product approval → Stripe checkout → paid-order download → dashboards) passed.
- **External hosting was not deployed or verified from this environment.** Do not treat an external deployment as successful until the post-deploy commands above pass against the real domain.
