# Setup Guide — PixelMart

This guide explains every command in beginner-friendly language. Run commands from the repository root (`C:\Assignment-PH\Assignment-10\PixelMart`) unless stated otherwise.

## 1. Prerequisites

| Tool    | Minimum                 | Check command                           |
| ------- | ----------------------- | --------------------------------------- |
| Node.js | 20.19+ (24 recommended) | `node --version`                        |
| npm     | 10+ (ships with Node)   | `npm --version`                         |
| Git     | any recent version      | `git --version`                         |
| MongoDB | 6+ (local or Atlas)     | `mongod --version` if installed locally |

A MongoDB connection is required to start the API. The web client can start without it, but API calls will fail until MongoDB is reachable.

## 2. Install dependencies

```bash
npm install
```

This installs every workspace at once: `apps/web`, `apps/server`, and `packages/shared`. It also creates `package-lock.json` — commit that file.

## 3. Configure environment variables

```bash
copy .env.example .env      # Windows
# cp .env.example .env      # macOS / Linux
```

Then edit `.env`. Generate a secure Better Auth secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the result into `BETTER_AUTH_SECRET`. Minimum required values to boot the API:

- `MONGODB_URI` — e.g. `mongodb://127.0.0.1:27017` or an Atlas connection string
- `MONGODB_DB` — e.g. `pixelmart`
- `BETTER_AUTH_SECRET` — the 32-byte hex value generated above
- `BETTER_AUTH_URL` — `http://localhost:3000` locally (the **web origin**, served through the Next.js `/api` proxy)
- `APP_URL` — `http://localhost:3000` locally
- `API_UPSTREAM_URL` — `http://localhost:4000` locally (server-only Express target for the `/api` proxy)
- `CORS_ORIGIN` — `http://localhost:3000` locally

> `.env` is git-ignored. Never commit real secrets, and never put a secret in a `NEXT_PUBLIC_` variable.

Private digital files use `STORAGE_PROVIDER=local` and `LOCAL_STORAGE_DIR=.storage` by default — **no Cloudflare R2 account is needed**. Stripe payments are verified on the success return — **no webhook is needed**. Optional providers (Stripe, Gemini, Google, Cloudinary, and opt-in R2) are documented in `.env.example`. Gemini is optional: without `GEMINI_API_KEY`, the AI assistant answers from a grounded catalog guide. Google login is implemented — see below.

### Google sign-in (optional but enabled)

1. In Google Cloud Console, create an OAuth 2.0 Client ID of type **Web application**.
2. Add this **Authorized redirect URI** exactly: `http://localhost:3000/api/auth/callback/google` (use your real `BETTER_AUTH_URL` / web origin in production — it is proxied to Express by Next.js).
3. Put the client ID and secret in `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env`. These are **server-only** secrets; never prefix them with `NEXT_PUBLIC_`.
4. The button appears on `/login` and `/register` by default. Set `NEXT_PUBLIC_GOOGLE_ENABLED=false` to hide it. Restart the API after changing Google credentials — provider registration happens at startup.
5. A Google sign-in creates the same buyer record in `users` as email registration. No Google account can become an admin through this flow.

## 4. Run the applications

Open two terminals.

**Terminal 1 — API:**

```bash
npm run dev:server
```

Starts Express on `http://localhost:4000` with `tsx watch`, so it restarts when you edit a file. On startup it connects to MongoDB and creates the indexes for the six application collections.

Check it:

```bash
curl http://localhost:4000/health
```

Expected: `{"status":"ok","mongo":true,...}`.

**Terminal 2 — web client:**

```bash
npm run dev:web
```

Starts Next.js on `http://localhost:3000`. Open that URL in a browser.

## 5. Create the initial admin (manual, once)

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, then run:

```bash
npm run seed:admin
```

The script is idempotent: re-running it changes nothing if the admin already exists, never overwrites an existing admin password, and refuses to promote an existing non-admin account.

## 5b. Optional sample catalog (local development only)

With MongoDB running, populate the public UI with a small demo catalog:

```bash
npm run seed:demo
```

It adds three categories, three approved sellers, eight products, and a handful of paid orders and verified reviews to the **existing six collections**. Ratings and sales counts are derived from those orders/reviews — no invented dashboard numbers. The script is idempotent and refuses to run when `NODE_ENV=production`. It is never called automatically. Delete the demo rows manually if you want a clean database.

## 6. Quality commands

| Command                | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run typecheck`    | Checks TypeScript types in all three workspaces |
| `npm run lint`         | Runs ESLint across the monorepo                 |
| `npm run lint:fix`     | Fixes auto-fixable lint issues                  |
| `npm run format`       | Formats all files with Prettier                 |
| `npm run format:check` | Fails if any file is not formatted              |
| `npm test`             | Runs Vitest unit/integration tests              |
| `npm run verify`       | Runs typecheck, lint, format check, and tests   |
| `npm run build`        | Production build of the web app                 |

Run `npm run verify` before committing.

## 7. Production-style run

```bash
npm run build
npm start --workspace apps/web
npm run start --workspace apps/server
```

## 8. Troubleshooting

| Symptom                                                     | Cause / fix                                                                         |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `Missing required environment variable: MONGODB_URI`        | `.env` is missing or not at the repo root. Copy `.env.example`.                     |
| `Missing required environment variable: BETTER_AUTH_SECRET` | Generate and paste a 32-byte secret (step 3).                                       |
| `MongoDB is not connected`                                  | Start MongoDB or check `MONGODB_URI`; the API must start after the DB is reachable. |
| `/health` returns `mongo: false`                            | The DB command failed; verify credentials/network in `MONGODB_URI`.                 |
| Port already in use                                         | Change `PORT` (API) or use `next dev -p 3001` (web).                                |
| Prettier check fails                                        | Run `npm run format`, then commit the changes.                                      |

## 9. Current scope

All core features are implemented: workspace/tooling, documentation, the six-collection data model, repositories, Better Auth with RS256 JWKS, Google sign-in, role/ownership middleware, `/me` profile and avatar uploads, auth UI, health endpoint, manual admin seed, public catalog APIs, the responsive storefront with dark/light theme, seller product CRUD, admin moderation, verified review CRUD, Stripe Checkout with verified fulfillment, buyer/seller/admin dashboards driven by MongoDB aggregations, server-only Gemini chat and recommendations, and a same-origin `/api` proxy so sign-in cookies are first-party on mobile browsers. Digital file upload/download is **metadata-only** until persistent private storage is configured; external hosting is not deployed from this environment.
