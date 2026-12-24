# Deployment — PixelMart

## Environments

| Env        | Purpose         | Data                                                             |
| ---------- | --------------- | ---------------------------------------------------------------- |
| Local      | Development     | Local MongoDB, Stripe test keys, R2 test bucket                  |
| Staging    | Integration/E2E | Separate MongoDB, Stripe test mode, separate R2 bucket           |
| Production | Live            | Managed MongoDB, Stripe live keys, private R2 bucket, Cloudinary |

Never share credentials across environments. Copy `.env.example` to `.env` and fill real values; `.env` is git-ignored.

## Build & run (beginner-friendly)

```bash
# 1. Install all workspace dependencies
npm install

# 2. Check types and run tests
npm run typecheck
npm test

# 3. Start the API (terminal 1)
npm run dev:server

# 4. Start the web app (terminal 2)
npm run dev:web

# 5. Create the first admin (once, manually)
npm run seed:admin
```

`npm run dev:server` uses `tsx watch` so the API restarts on file changes. `npm run dev:web` starts Next.js in development mode. Open `http://localhost:3000` for the site and `http://localhost:4000/health` for the API health check.

## Containers

Multi-stage Dockerfiles per app, running as a non-root user, with compiled output only. Secrets are injected at runtime from the platform's secret store — never baked into images.

## Infrastructure

- **Server:** stateless Express container(s) behind a reverse proxy/load balancer.
- **Database:** managed MongoDB (e.g., Atlas) with backups; indexes created on startup by `createIndexes()`.
- **Files:** private Cloudflare R2 bucket (S3-compatible) for digital products; Cloudinary for public images.
- **Payments:** Stripe webhook endpoint must be publicly reachable over HTTPS.
- **AI:** Gemini API key stored server-side only.

## CI/CD

GitHub Actions pipeline: install → typecheck → lint/tests → build → deploy web and server → run `createIndexes()` → smoke test `/health` and webhook reachability. The admin seed is **manual** and is not part of automated deployment.

## Environment variables

Server (secrets): `NODE_ENV`, `PORT`, `LOG_LEVEL`, `APP_URL`, `BETTER_AUTH_URL`, `CORS_ORIGIN`, `MONGODB_URI`, `MONGODB_DB`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional social login), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, `SIGNED_URL_TTL_SECONDS`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEMINI_API_KEY` (optional, enables live AI picks; otherwise bestseller fallback), `GEMINI_MODEL` (optional, default `gemini-2.5-flash`), and seed-only `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

Client (public only): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`. No secret may use the `NEXT_PUBLIC_` prefix.

## Post-deploy checklist

- [ ] `/health` returns OK.
- [ ] `/api/auth/jwks` is reachable by clients.
- [ ] Stripe webhook endpoint verifies events and is not replaying duplicates.
- [ ] R2 bucket is private; signed URLs expire; no public bucket policy.
- [ ] Admin seed run manually once; admin password not stored in code.
- [ ] Monitoring/alerts configured for 5xx rates and failed webhooks.
- [ ] Rollback: redeploy previous image tag; DB changes are additive/compatible.
