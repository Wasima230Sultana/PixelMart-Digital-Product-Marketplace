# PixelMart

Production-ready, multi-vendor marketplace for **digital products**, built with Next.js App Router, Express, MongoDB, Better Auth, Stripe, Gemini, and Framer Motion. **Private local disk storage (no Cloudflare R2 required) and Stripe success-return verification (no webhook).**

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
apps/web          Next.js App Router client (Tailwind + shadcn/ui + Framer Motion)
apps/server       Express API (auth, RBAC, payments, storage, AI)
packages/shared   Shared types, Zod schemas, role/permission constants
docs              The ten design documents + screenshots/
```

We use **npm workspaces** (no extra package manager required).

## Getting started

```bash
npm install                  # install every workspace at once
npm run verify               # typecheck + lint + format check + tests
npm run dev:server           # API at http://localhost:4000
npm run dev:web              # site at http://localhost:3000
npm run seed:demo            # optional local sample catalog for the storefront
```

Quality commands: `npm run typecheck`, `npm run lint`, `npm run lint:fix`, `npm run format`, `npm run format:check`, `npm test`, `npm run build`.

Copy `.env.example` to `.env` and fill in real values before starting the server. Never commit `.env`.

Create the first admin **once, manually**:

```bash
# set ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD in .env first
npm run seed:admin
```

The seed is idempotent and will never overwrite an existing admin password or promote an existing non-admin account.

## Features implemented

- **Auth & RBAC:** email/password + optional Google sign-in via Better Auth (MongoDB adapter), httpOnly cookies, RS256 JWTs verified via JWKS, live role/status re-read from MongoDB on every request, strict ownership checks, suspended-account blocking.
- **Storefront:** responsive navbar/footer, hero search, categories, featured/trending products, featured creators, verified reviews, Explore Products with filters/sorting/pagination, product details, loading/empty/error states.
- **AI assistant & recommendations:** `POST /api/ai/chat` answers **any** question (including "What is PixelMart about?"), grounded in app facts and a live approved-product snapshot; recommendations (`GET /api/ai/recommendations`) return only MongoDB-verified approved product IDs. Gemini runs exclusively in Express (`GEMINI_API_KEY`, default `gemini-3.5-flash-lite`), with a grounded catalog fallback when unavailable, strict validation, output sanitization, rate limiting, and no browser key. Available via the homepage AI discovery section and the floating **Ask AI** widget on every route.
- **Seller & admin management:** buyer seller applications with resubmission/rejection reasons, admin approval that promotes to seller, seller product CRUD/draft→review→approval lifecycle, admin moderation with reasons, category management, private scoped file upload tickets.
- **Private files (no R2):** `STORAGE_PROVIDER=local` by default in **all** environments; files are stored in `LOCAL_STORAGE_DIR` outside `apps/web/public` and served via 300-second HMAC-signed `/api/storage/upload` and `/api/storage/download` URLs with paid-order rechecks at read time. R2 is strictly opt-in.
- **Cart & Stripe payments (no webhook):** buyer-only cart/checkout, server-computed USD totals, `POST /api/orders/checkout` creates a Stripe Checkout session, `POST /api/orders/verify` retrieves the session from Stripe on the success return and atomically fulfills the order once. Repeat purchases are blocked; downloads unlock only after verification.
- **Admin payment confirmation:** admins can manually confirm a `pending_payment` order from the platform dashboard's Orders tab (`POST /api/admin/orders/:id/confirm-payment`), using the same idempotent pending→paid transition, sales-counter increment, and ownership rules.
- **Profile updates:** `/me` includes an **Edit profile** form for display name (`PATCH /api/me`); role/status/user id are rejected by strict validation, and Better Auth's user record stays in sync.
- **Role-scoped dashboards:** `/me/dashboard`, `/seller/dashboard`, `/admin/dashboard` compute every statistic from MongoDB aggregations — no hardcoded numbers.
- **Reviews:** verified reviews from paid buyer orders, with admin hide moderation.

## Screenshots

Captured from the live production-mode stack (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)):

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

## Direct Node.js deployment (Railway / Render, local storage, no R2)

```bash
npm ci
npm run build
LOCAL_STORAGE_DIR=.storage npm run start --workspace apps/server
```

On Railway or Render, deploy the API from the repository root with Build Command `npm ci` and Start Command `npm run start --workspace apps/server`, attach a persistent volume/disk and point `LOCAL_STORAGE_DIR` at it (e.g. `/data/pixelmart-storage`). Deploy the frontend separately to Vercel (`Root Directory: apps/web`, `NEXT_PUBLIC_API_URL=https://<backend-domain>`). See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Verification status

- `npm run verify` and `npm run build` pass; 91 automated tests pass.
- Live development stack (`http://localhost:3000` + `http://localhost:4000`) was audited across all 23 frontend routes on direct GET (refresh), public/protected API endpoints, CORS, security headers, auth/RBAC, AI answers, and JWKS — 56/56 checks passed.
- A local **production-mode** stack (`NODE_ENV=production`, built Next.js client, Express production startup, private local volume, Stripe test mode, live Gemini) passed 56/56 route/API/CORS/auth/AI checks and 22/22 E2E checks (admin login → seller approval → private file upload → product approval → Stripe checkout → paid-order download → dashboards).
- **External hosting has not been deployed or verified from this environment.** Follow the post-deploy checklist in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) before claiming an external deployment is live.

## Rules reminder

Exactly three roles (admin, seller, buyer) and exactly six application collections. No dummy dashboard data. No frontend secrets. No feature considered complete without passing tests.
