# PixelMart

Production-ready, multi-vendor marketplace for **digital products**, built with Next.js App Router, Express, MongoDB, Better Auth, Stripe, Cloudflare R2, Cloudinary, Gemini, and Framer Motion.

## Documentation

Start with the [Setup guide](docs/SETUP.md) — it explains every command in beginner-friendly language. Then open the detailed docs:

- [SRS](docs/SRS.md) — scope, actors, constraints, locked decisions
- [Functional requirements](docs/FUNCTIONAL-REQUIREMENTS.md) — numbered requirements by phase
- [Non-functional requirements](docs/NON-FUNCTIONAL-REQUIREMENTS.md) — quality targets
- [Database](docs/DATABASE.md) — the **exactly six** application collections, indexes, aggregations
- [API](docs/API.md) — endpoints, permissions, auth/payment/file flows
- [Architecture](docs/ARCHITECTURE.md) — topology, layering, trust model
- [Roadmap](docs/DEVELOPMENT-ROADMAP.md) — phases and feature dependencies
- [Security](docs/SECURITY.md) — auth, JWT/JWKS, RBAC, ownership, payments, files
- [Testing](docs/TESTING.md) — test layers and quality gates
- [Deployment](docs/DEPLOYMENT.md) — environments, build, CI/CD, env vars

## Repository layout

```
apps/web          Next.js App Router client (Tailwind + shadcn/ui + Framer Motion)
apps/server       Express API (auth, RBAC, payments, storage, AI)
packages/shared   Shared types, Zod schemas, role/permission constants
docs              The ten design documents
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

## Current status

**Phases 0–5** are implemented: workspace/tooling foundation, documentation, validated env config, error/logging infrastructure, the six collection schemas and indexes, repositories, Better Auth with a MongoDB adapter, the manual admin seed, full auth/RBAC, the public storefront, seller/admin management, and buyer cart/checkout/payments.

Phase 2 delivers:

- Email/password registration (always a buyer), login, logout and httpOnly session cookies, plus Google sign-in on both auth pages (one reusable button, same buyer hook).
- A complete public storefront: responsive navbar/footer, hero search, categories, featured and trending products, featured creators, verified reviews, Explore Products with filters/pagination, and product details — all fed by real read APIs and showing loading/empty/error states.
- RS256 JWTs from Better Auth's JWT plugin; Express verifies them against JWKS and re-reads role/status from MongoDB on every request.
- `verifyToken`, `verifyAdmin`, `verifySeller`, `verifyBuyer` and ownership guards; suspended accounts are blocked.
- Next.js login, register, account (`/me`) and session menu built from reusable shadcn-style components. The browser exchanges its cookie for a JWT and refreshes it after a reload or expiry.

Security tests pass (`npm test`): tampered/expired/`alg: none` tokens, role escalation via token claims or request bodies, blocked accounts, expired and signed-out sessions, reload persistence and ownership checks. Public API tests cover filtering, visibility rules, highlights, detail data and the dev-only seed.

Phases 3 and 4 add:

- Admin category management (`/admin/categories`) and buyer seller applications with resubmission, rejection reasons and approval that promotes the applicant to seller (`/seller-applications`, `/admin/applications`).
- Seller product CRUD with strict ownership (`/seller/products`) — draft → submit → `pending_review` → approved/rejected; editing price, description or the digital file of a live product returns it to review; deleting archives it.
- Seller-only short-lived storage tickets (`/seller/uploads/sign`); every object key is scoped to `sellers/<sellerId>/` and files stay private. `STORAGE_PROVIDER=local` (development only) writes to `LOCAL_STORAGE_DIR` outside `apps/web/public`; production keeps using Cloudflare R2.
- Admin moderation (`/admin/products`) with required rejection reasons. Only approved products from active sellers are public.
- Reusable role-gated shadcn-style screens: `/apply`, `/seller/products`, `/seller/products/new`, `/seller/products/[id]/edit`, `/admin/products`, `/admin/applications`, `/admin/categories`.
- `apps/server/src/routes/management.test.ts` covers the full permission matrix, ownership violations, status transitions, rejection reasons, scoped uploads and order-item snapshot durability.

The catalog now supports combined search, category, price, rating and file-type filters with all five sort options, Mongo-backed pagination and URL-synchronized controls (`apps/server/src/routes/catalog-filters.test.ts`). Private downloads are available via `/products/:id/download` — they still require a paid order, and the local storage endpoints recheck entitlement before streaming (never from a public path).

Phase 5 adds buyer cart and Stripe payments (no webhook):

- A `localStorage`-backed cart (`/cart`) with add-to-cart buttons on catalog cards and product detail pages; `/checkout` is buyer-gated and recalculates all totals on the server.
- `POST /api/orders/checkout` creates or renews a `pending_payment` order and Stripe Checkout Session using `STRIPE_SECRET_KEY`, and returns the public `STRIPE_PUBLISHABLE_KEY` for Stripe.js redirect (with Checkout URL fallback). Owned products are blocked with `409 ALREADY_OWNED`.
- `POST /api/orders/verify` retrieves the Checkout Session from Stripe on the success return, checks `paid`/amount/currency and order ownership, and performs an atomic `pending_payment → paid` transition. Unique indexes and the partial unique `purchaseKey` index prevent duplicate fulfillment; replayed calls are no-ops. Downloads unlock only after verification.
- Reusable `/checkout/success`, `/checkout/failed`, `/checkout/cancel` pages and `/orders` purchase history with re-download; `apps/server/src/routes/orders.test.ts` covers the full payment matrix.

Role-scoped dashboards (Phase 7, aggregation half):

- `GET /api/dashboard/overview`, `/orders`, `/products`, `/reviews` and `/users` compute every statistic from MongoDB pipelines (`$match`, `$unwind`, `$lookup`, `$group`, `$facet`) over the six application collections — no dummy numbers. Gross sales, 10% per-item commission, net earnings, purchase counts, owned products and visible-review distributions all come from real paid orders and reviews.
- Every endpoint verifies the JWT/JWKS or session, re-reads the live user role/status and scopes pipelines by the authenticated application user id; role/status/user id cannot be supplied by the client.
- Reusable dashboard UI (`apps/web/src/components/dashboard/`) powers `/me/dashboard` (buyer), `/seller/dashboard` (seller), `/admin/dashboard` (admin) and `/dashboard` (role redirect) with KPI cards, charts, tabbed tables, URL-synced filters, pagination and loading/empty/error states.
- `apps/server/src/routes/dashboard.test.ts` verifies the exact aggregated amounts and the full role/ownership matrix.

AI product recommendations (Phase 7, AI half):

- `GET /api/ai/recommendations?q=...&productId=...&limit=4` is public and calls Gemini **only from Express** (`GEMINI_API_KEY` header, redacted from logs, optional `GEMINI_MODEL`). No key or AI SDK is shipped to the browser.
- Gemini receives only public data for up to 24 approved, active products from active sellers; returned IDs are deduplicated, validated as ObjectIds, and re-checked against the live approved-product MongoDB filter before real `ProductSummary` objects are returned. Invalid or hallucinated IDs are discarded.
- On provider errors, missing key, timeouts or zero valid IDs, it falls back to real best-selling approved products with `source: "fallback"`. A reusable `RecommendationsSection` renders loading, empty, error/retry and honest AI-vs-bestseller labels on the homepage and product detail page.
- `apps/server/src/routes/ai.test.ts` covers valid ID mapping, forged/draft/suspended/duplicate ID rejection, fallback paths, prompt data boundaries, validation and key safety.

Later phases (review creation/moderation, hardening, deployment) are **not yet implemented** and require approval before starting.

### Where authentication lives

| Concern            | File                                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Better Auth setup  | `apps/server/src/auth/auth.ts`                                                                                                                 |
| JWT/JWKS + RBAC    | `apps/server/src/auth/verify.ts`                                                                                                               |
| Protected profile  | `apps/server/src/routes/me.ts`                                                                                                                 |
| Ownership guards   | `apps/server/src/lib/ownership.ts`                                                                                                             |
| Browser auth       | `apps/web/src/lib/auth-client.ts`, `apps/web/src/lib/api.ts`                                                                                   |
| Auth screens       | `apps/web/src/components/auth/`                                                                                                                |
| Public catalog API | `apps/server/src/services/catalog.service.ts`, `apps/server/src/routes/public.ts`                                                              |
| Storefront         | `apps/web/src/components/home/`, `apps/web/src/components/products/`, `apps/web/src/hooks/use-public-data.ts`                                  |
| Cart / checkout    | `apps/web/src/lib/cart.tsx`, `apps/web/src/lib/orders-api.ts`, `apps/web/src/components/cart/`, `apps/web/src/components/checkout/`            |
| Orders & payments  | `apps/server/src/services/order.service.ts`, `apps/server/src/lib/stripe.ts`, `apps/server/src/routes/orders.ts`                               |
| Dashboards         | `apps/server/src/repositories/dashboard.repository.ts`, `apps/server/src/services/dashboard.service.ts`, `apps/server/src/routes/dashboard.ts` |
| Dashboard UI       | `apps/web/src/components/dashboard/`, `apps/web/src/lib/dashboard-api.ts`, `apps/web/src/lib/dashboard-filters.ts`                             |
| AI recommendations | `apps/server/src/lib/gemini.ts`, `apps/server/src/services/recommendation.service.ts`, `apps/server/src/routes/ai.ts`                          |
| AI UI              | `apps/web/src/components/ai/recommendations-section.tsx`, `apps/web/src/lib/ai-api.ts`                                                         |

## Rules reminder

Exactly three roles (admin, seller, buyer) and exactly six application collections. No dummy dashboard data. No frontend secrets. No feature considered complete without passing tests.
