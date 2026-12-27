# PixelMart

Production-ready, multi-vendor marketplace for **digital products**, built with Next.js App Router, Express, MongoDB, Better Auth, Stripe, Gemini, and Framer Motion. Three strict roles (`buyer`, `seller`, `admin`), **exactly six application collections**, Stripe Checkout verified on the success return (**no webhook**), and server-only Gemini AI.

> **Digital file delivery status:** products retain private asset metadata (`fileKey`, file name, MIME type, size), and paid buyers are entitlement-checked, but actual file upload/download is currently **disabled**. Sellers receive no upload destination and buyers receive a clear "file unavailable — seller must add file delivery storage" message. Signed local-disk endpoints exist for development/testing only and are turned off in production. See [Digital files](#digital-files) below.

## Documentation

Start with the [Setup guide](docs/SETUP.md) — it explains every command in beginner-friendly language. Then open the detailed docs:

- [SRS](docs/SRS.md) — scope, actors, constraints, locked decisions
- [Functional requirements](docs/FUNCTIONAL-REQUIREMENTS.md) — numbered requirements by phase
- [Non-functional requirements](docs/NON-FUNCTIONAL-REQUIREMENTS.md) — quality targets
- [Database](docs/DATABASE.md) — the **exactly six** application collections, indexes, aggregations
- [API](docs/API.md) — endpoints, permissions, auth/payment/file/AI flows
- [Architecture](docs/ARCHITECTURE.md) — topology, layering, trust model
- [Roadmap](docs/DEVELOPMENT-ROADMAP.md) — phases and feature dependencies
- [Security](docs/SECURITY.md) — auth, JWT/JWKS, RBAC, ownership, payments, files, CORS
- [Testing](docs/TESTING.md) — test layers and quality gates
- [Deployment](docs/DEPLOYMENT.md) — environments, production config, verification checklist

## Repository layout

```
apps/web          Next.js 16 App Router client (Tailwind 4 + shadcn/ui + Framer Motion)
apps/server       Express 5 API (auth, RBAC, payments, reviews, AI, storage contracts)
packages/shared   Shared TypeScript types, Zod schemas, role/permission constants
docs              Design & operations documents + screenshots/
```

We use **npm workspaces** (no extra package manager required). Node.js 20+ and MongoDB 6+ are required.

## Getting started

```bash
npm install                  # install every workspace at once
copy .env.example .env       # Windows (macOS/Linux: cp .env.example .env)
npm run dev:server           # API at http://localhost:4000 (terminal 1)
npm run dev:web              # site at http://localhost:3000 (terminal 2)
```

Fill in real values in `.env` before starting the server. **Never commit `.env`.** Minimum values to boot:

| Variable                                                       | Purpose                                             |
| -------------------------------------------------------------- | --------------------------------------------------- |
| `MONGODB_URI`, `MONGODB_DB`                                    | MongoDB connection and database name                |
| `BETTER_AUTH_SECRET`                                           | ≥32-byte random secret (JWKS/signing)               |
| `APP_URL`, `BETTER_AUTH_URL`, `CORS_ORIGIN`                    | **Web origin** (JWT audience/issuer + CORS)         |
| `API_UPSTREAM_URL`                                             | Server-only Express target for Next.js `/api` proxy |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`      | Stripe Checkout (USD, test keys locally)            |
| `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL`, `STRIPE_FAILED_URL` | Checkout return URLs                                |

Generate the secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Optional features (all server-side secrets unless marked public):

- `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) — live AI answers; without a key, the assistant uses a grounded catalog fallback.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google sign-in; `NEXT_PUBLIC_GOOGLE_ENABLED=false` hides the button.
- `IMGBB_API_KEY` — required only for **profile photo uploads** (`POST /api/me/avatar`).
- `R2_*`, `LOCAL_STORAGE_DIR`, `SIGNED_URL_TTL_SECONDS`, `CLOUDINARY_*` — declared for optional/experimental storage; see [Digital files](#digital-files).

Create the first admin **once, manually**:

```bash
# set ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD in .env first
npm run seed:admin
```

The seed is idempotent: it never overwrites an existing admin password or promotes an existing non-admin account.

Optional local sample catalog (development only, refuses `NODE_ENV=production`):

```bash
npm run seed:demo
```

Quality commands:

| Command                | What it does                                     |
| ---------------------- | ------------------------------------------------ |
| `npm run typecheck`    | TypeScript check in all three workspaces         |
| `npm run lint`         | ESLint across the monorepo                       |
| `npm run lint:fix`     | Auto-fix ESLint issues                           |
| `npm run format`       | Format all files with Prettier                   |
| `npm run format:check` | Check Prettier formatting                        |
| `npm test`             | Vitest unit/integration tests                    |
| `npm run build`        | Production build of shared package + Next.js app |
| `npm run verify`       | typecheck + lint + format check + tests          |

## Roles & data model

| Role     | Can do                                                                                                                       | Cannot do                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `buyer`  | Browse, buy, re-download owned products, write/edit/delete own reviews, view own orders                                      | Sell, review others' products as seller |
| `seller` | Apply to sell, manage own products, submit for approval, view sales dashboard                                                | Buy, download, write reviews            |
| `admin`  | Approve/reject applications and products, manage categories, hide reviews, suspend users, verify payment, platform dashboard | Buy, download, write reviews            |

**Exactly six application collections:** `users`, `products`, `categories`, `sellerApplications`, `orders`, `reviews`. Better Auth manages its own `user`, `session`, `account`, and `verification` collections separately. No seventh application collection exists.

## Features implemented

- **Auth & RBAC:** email/password + optional Google OAuth via Better Auth (MongoDB adapter), httpOnly **first-party** session cookies (same-origin `/api` proxy through Next.js so mobile browsers don't block sign-in), 15-minute RS256 JWTs verified via JWKS (`/api/auth/jwks`), live role/status re-read from `users` on every request, strict ownership checks in services, and suspended-account blocking. JWTs contain only `authUserId` — never a role.
- **Storefront & UX:** responsive navbar/footer, dark/light theme switcher (dark default, persisted in `localStorage`), Framer Motion scroll reveals, hero search, categories, featured/trending products, featured creators, verified reviews, Explore Products with URL-mirrored filters/sorting/pagination, product detail pages with `isOwned` / `myReview`, and proper loading/empty/error states.
- **Profile & photos:** `/me` updates `displayName`, `avatarUrl`, `phone`, and `bio` (`PATCH /api/me`); role, status, and ids are rejected by strict Zod schemas, and Better Auth's user record stays in sync. `POST /api/me/avatar` validates JPEG/PNG/WebP magic bytes (≤5 MB) and uploads to ImgBB over HTTPS (`IMGBB_API_KEY`).
- **AI assistant & recommendations:** `POST /api/ai/chat` and `GET /api/ai/recommendations` call Gemini only from Express (`GEMINI_API_KEY`, default `gemini-3.5-flash-lite`), grounded in live approved-product snapshots. Every product ID is verified against MongoDB; forged/hallucinated IDs are discarded. Includes a deterministic grounded fallback, strict validation, output sanitization, and IP rate limiting (30 req/min). Available via the homepage AI discovery section and the floating **Ask AI** widget on every route. No browser AI key exists.
- **Seller & admin management:** buyer seller applications with resubmission and rejection reasons; admin approval promotes to seller; seller product CRUD with `draft → pending_review → approved | rejected` lifecycle (sensitive edits return to review); admin moderation with required rejection reasons; admin category CRUD with activate/deactivate; role-scoped management pages.
- **Verified reviews:** active buyers with a paid order can create one review per product, and update or delete only their own (`POST /api/reviews`, `PATCH/DELETE /api/reviews/:id`). Public feeds include a review only while its linked paid order matches buyer and product; admin can hide reviews; product rating totals stay synchronized.
- **Cart & Stripe payments (no webhook):** buyer-only cart/checkout, server-computed USD integer-cent totals, `POST /api/orders/checkout` creates/reuses a Stripe Checkout Session, and `POST /api/orders/verify` retrieves the session from Stripe on `/checkout/success` and atomically fulfills the order once. Repeat purchases are blocked; cancelled sessions can be retried; transaction references and immutable item snapshots appear in `/orders/me` and `/orders/:id`.
- **Admin payment verification:** admins can trigger `POST /api/admin/orders/:id/confirm-payment` ("Verify payment" in the admin Orders tab). It still requires Stripe to confirm a `complete` + `paid` session with matching amount/currency, records `adminConfirmedBy`, and uses the same idempotent fulfillment rules — an unpaid session can never be marked paid.
- **Role-scoped dashboards:** `/me/dashboard`, `/seller/dashboard`, `/admin/dashboard` (with `/dashboard` redirecting by role) compute every KPI, chart series, and table from MongoDB aggregation pipelines (`$match`, `$group`, `$lookup`, `$facet`, `$dateToString`) — no hardcoded statistics. Range (`30d`/`90d`/`12m`), date, status, rating and search filters survive refresh via URL parameters.

## Digital files

Digital asset metadata is stored on each product (`fileKey`, `fileName`, `mimeType`, `sizeBytes`), but **no upload target or download URL is issued in the current implementation**:

- `POST /api/seller/uploads/sign` returns a seller-scoped `fileKey` with `uploadUrl: null`.
- `GET /api/products/:id/download` verifies authentication and a paid order containing the product, then returns `url: null` with a clear message that file delivery must be configured by the seller before the file can be downloaded. Entitlement is bound to order ownership, not current role.
- Development-only signed local-disk endpoints (`/api/storage/upload`, `/api/storage/download`) use 300-second HMAC tokens and recheck paid-order entitlement at read time, but are **disabled when `NODE_ENV=production`**. An `r2` signer is present as an opt-in provider, and `assertDigitalFileStorageEnabled()` guards production file delivery.

Public profile photos use ImgBB (`IMGBB_API_KEY`); Cloudinary env variables are declared but not used by the current implementation.

## Key endpoints

The full endpoint/permission matrix is in [docs/API.md](docs/API.md).

| Area        | Endpoints                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth & me   | `/api/auth/*`, `/api/me`, `PATCH /api/me`, `POST /api/me/avatar`, `/api/me/owned-products`                                                           |
| Public      | `/api/products`, `/api/products/:slug`, `/api/products/highlights`, `/api/categories`, `/api/creators`, `/api/reviews`, `/api/products/:id/download` |
| Reviews     | `POST /api/reviews`, `PATCH /api/reviews/:id`, `DELETE /api/reviews/:id`                                                                             |
| Seller      | `/api/seller/products*`, `/api/seller/uploads/sign`, `/api/seller-applications*`                                                                     |
| Admin       | `/api/admin/applications*`, `/api/admin/categories*`, `/api/admin/products*`, `POST /api/admin/orders/:id/confirm-payment`                           |
| Orders & AI | `POST /api/orders/checkout`, `POST /api/orders/verify`, `/api/orders/me`, `/api/orders/:id`, `POST /api/ai/chat`, `GET /api/ai/recommendations`      |
| Dashboards  | `/api/dashboard/overview`, `/orders`, `/products`, `/reviews`, `/users`                                                                              |
| Health      | `GET /health`                                                                                                                                        |

All protected endpoints require a Bearer JWT (or a valid Better Auth cookie) and re-read live user status/role from MongoDB. Success responses use `{ "data": ... }`; errors use `{ "error": { "code", "message", "details"?, "requestId" } }`.

## Screenshots

Captured from a locally running production-mode stack:

| Screen                                  | Image                                                   |
| --------------------------------------- | ------------------------------------------------------- |
| Homepage hero                           | ![Home](docs/screenshots/home.png)                      |
| AI discovery, chat & live Gemini answer | ![AI answer](docs/screenshots/ai-chat-answer.png)       |
| AI assistant starter state              | ![AI assistant](docs/screenshots/ai-assistant.png)      |
| Catalog                                 | ![Catalog](docs/screenshots/catalog.png)                |
| Product detail                          | ![Product detail](docs/screenshots/product-detail.png)  |
| Login                                   | ![Login](docs/screenshots/login.png)                    |
| Cart                                    | ![Cart](docs/screenshots/cart.png)                      |
| Role-gated admin dashboard              | ![Dashboard gate](docs/screenshots/dashboard-gated.png) |

## Production run & deployment

```bash
npm ci
npm run build
npm run start --workspace apps/server   # API (terminal 1)
npm start --workspace apps/web          # Next.js client (terminal 2)
```

The browser only calls the **web origin** (`/api/*`); Next.js rewrites those requests to `API_UPSTREAM_URL` so the Better Auth session cookie is **first-party** and sign-in works on mobile browsers (iOS Safari / Chrome Android). For hosting, deploy Express directly with Node.js (Railway / Render) from the repository root (`npm ci` → `npm run start --workspace apps/server`), deploy `apps/web` on Vercel with `API_UPSTREAM_URL=https://<backend-domain>` set before building, set `APP_URL` and `BETTER_AUTH_URL` to the **same web origin**, and keep `COOKIE_CROSS_SITE=false`. Run `npm run seed:admin` once against the production database. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the full variable table and post-deploy checklist.

## Verification status

- `npm run typecheck` passes in all three workspaces; `npm run build` passes (23 Next.js routes).
- `npm run lint` passes with **0 errors** (1 non-blocking `@next/next/no-img-element` warning in `apps/web/src/components/auth/photo-field.tsx`).
- `npm test` passes: **97 tests** across 18 test files (87 server + 10 shared), covering auth/JWKS, RBAC/ownership, catalog filters, management flows, orders/payment idempotency, reviews, profiles, dashboards, local storage, and shared schemas.
- `npm run format:check` currently flags 22 files with formatting differences, so `npm run verify` fails at that step until you run `npm run format` once and commit the formatting changes.
- **External hosting has not been deployed or verified from this environment.** Complete the post-deploy checklist in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) before claiming an external deployment is live.

## Rules reminder

Exactly three roles (admin, seller, buyer) and exactly six application collections. No dummy dashboard data. No frontend secrets. No feature considered complete without passing tests.
