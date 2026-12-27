# API Documentation — PixelMart

The browser uses the web origin's `/api` base URL; Next.js rewrites these requests to Express. For local direct API testing, use `http://localhost:4000/api`. Open the API root (`GET /`) to confirm the backend is connected; the response is the plain-text message `Backend connected`. Health check: `GET /health` (proxied through the web origin).

## Conventions

- Protected endpoints require `Authorization: Bearer <JWT>`.
- Success: `{ "data": ... }`. Failure: `{ "error": { "code": "STRING_CODE", "message": "Human readable", "details"?: ..., "requestId": "..." } }`.
- Validation errors use `400 VALIDATION_ERROR` with field details. Auth `401 UNAUTHORIZED`, forbidden `403 FORBIDDEN`, missing `404 NOT_FOUND`, conflict `409 CONFLICT`/`ALREADY_OWNED`, rate limit `429 RATE_LIMITED`, server `500 INTERNAL_ERROR`.
- Prices are integer USD cents; the client never submits prices, roles, ids, or status.

## Endpoints & permissions

Implemented endpoints (all protected endpoints re-read the live user from MongoDB):

| Method | Endpoint                          | Access                    | Purpose                                                        |
| ------ | --------------------------------- | ------------------------- | -------------------------------------------------------------- |
| GET    | `/`                               | Public                    | Plain-text backend connection confirmation                     |
| POST   | `/auth/sign-up/email`             | Public                    | Register (always creates buyer)                                |
| POST   | `/auth/sign-in/email`             | Public                    | Log in                                                         |
| POST   | `/auth/sign-in/social`            | Public                    | Start Google OAuth (`provider: google`)                        |
| POST   | `/auth/sign-out`                  | Authenticated             | Log out                                                        |
| GET    | `/auth/get-session`               | Public/Auth               | Session info                                                   |
| GET    | `/auth/jwks`                      | Public                    | Public keys for JWT verification                               |
| GET    | `/auth/token`                     | Authenticated (cookie)    | Exchange session cookie for a JWT                              |
| GET    | `/me`                             | Authenticated             | Current profile, role, status                                  |
| PATCH  | `/me`                             | Authenticated             | Update display name, avatar, phone and bio                     |
| GET    | `/me/owned-products`              | Buyer                     | Ids of paid products (Buy Now gating)                          |
| GET    | `/products`                       | Public (+ optional buyer) | Search/filter/sort/paginate                                    |
| GET    | `/products/highlights`            | Public                    | Featured + trending products                                   |
| GET    | `/products/:slug`                 | Public (+ optional buyer) | Detail with `isOwned` for a buyer                              |
| GET    | `/categories`                     | Public                    | Active categories with product counts                          |
| GET    | `/creators`                       | Public                    | Featured active sellers                                        |
| GET    | `/reviews`                        | Public                    | Recent visible reviews                                         |
| POST   | `/reviews`                        | Buyer                     | Create one verified review for a paid product                  |
| PATCH  | `/reviews/:id`                    | Buyer, **owner**          | Update own review                                              |
| DELETE | `/reviews/:id`                    | Buyer, **owner**          | Delete own review                                              |
| POST   | `/seller-applications`            | Buyer                     | Submit or resubmit an application                              |
| GET    | `/seller-applications/me`         | Buyer                     | Own application (`null` when none)                             |
| GET    | `/admin/applications`             | Admin                     | List applications (`?status=pending\|approved\|rejected`)      |
| POST   | `/admin/applications/:id/approve` | Admin                     | Approve → applicant role becomes seller                        |
| POST   | `/admin/applications/:id/reject`  | Admin                     | Reject (+ optional reason)                                     |
| GET    | `/admin/categories`               | Admin                     | All categories with public product counts                      |
| POST   | `/admin/categories`               | Admin                     | Create category                                                |
| PATCH  | `/admin/categories/:id`           | Admin                     | Update category                                                |
| DELETE | `/admin/categories/:id`           | Admin                     | Deactivate category                                            |
| GET    | `/seller/products`                | Seller                    | Own products in every status                                   |
| POST   | `/seller/products`                | Seller                    | Create draft                                                   |
| GET    | `/seller/products/:id`            | Seller, **owner**         | Own product detail                                             |
| PATCH  | `/seller/products/:id`            | Seller, **owner**         | Edit; sensitive edits return to review                         |
| DELETE | `/seller/products/:id`            | Seller, **owner**         | Archive (soft delete)                                          |
| POST   | `/seller/products/:id/submit`     | Seller, **owner**         | Draft/rejected → `pending_review`                              |
| POST   | `/seller/uploads/sign`            | Seller                    | Scoped, short-lived PUT URL (R2 or local dev)                  |
| GET    | `/products/:id/download`          | Authenticated, paid owner | Short-lived private download URL                               |
| POST   | `/orders/checkout`                | Buyer                     | Create/reuse order + Stripe Checkout Session                   |
| POST   | `/orders/verify`                  | Authenticated             | Verify Stripe session from return URL; fulfill idempotently    |
| GET    | `/orders/me`                      | Authenticated             | Own order history                                              |
| GET    | `/orders/:id`                     | Authenticated, **owner**  | Own order detail                                               |
| GET    | `/admin/products`                 | Admin                     | Products (`?status=draft\|pending_review\|approved\|rejected\|archived`) |
| POST   | `/admin/products/:id/approve`     | Admin                     | `pending_review` → `approved`                                  |
| POST   | `/admin/products/:id/reject`      | Admin                     | `pending_review` → `rejected` (reason required)                |
| POST   | `/admin/products/:id/archive`     | Admin                     | Archive a product (soft delete; removes it from public catalog) |
| DELETE | `/admin/products/:id`             | Admin                     | Permanently delete only when no order/review history exists     |
| POST   | `/admin/reviews/:id/remove`       | Admin                     | Hide review with author-visible moderation reason              |
| PATCH  | `/admin/users/:id/role`           | Admin                     | Change role to buyer, seller, or admin; protects last active admin |
| PATCH  | `/admin/users/:id/status`         | Admin                     | Block or unblock an account; protects last active admin        |
| GET    | `/health`                         | Public                    | Liveness                                                       |

Planned for later phases (not implemented yet): `/seller/orders`.

## Query contract: `GET /products`

| Param                  | Type          | Notes                                                       |
| ---------------------- | ------------- | ----------------------------------------------------------- |
| `q`                    | string        | Text search on title/description/tags                       |
| `category`             | string        | Category slug                                               |
| `minPrice`, `maxPrice` | integer cents | Range filter                                                |
| `minRating`            | integer 1–5   | Products rated at least this value                          |
| `fileType`             | enum          | `zip`, `pdf`, `epub`, `text`, `other` (private asset MIME)  |
| `tags`                 | csv           | Match any tag                                               |
| `sort`                 | enum          | `price_asc`, `price_desc`, `newest`, `rating`, `bestseller` |
| `page`                 | integer ≥ 1   | Default 1                                                   |
| `limit`                | integer ≤ 50  | Default 12                                                  |

Response: `{ "data": { "items": ProductSummary[], "total": number, "page": number, "limit": number, "totalPages": number } }`.

## Authentication & JWT verification flow

Google sign-in uses the same endpoint and the same `users` hook (new accounts are buyers). The browser opens the returned authorize URL; Google redirects to `${BETTER_AUTH_URL}/api/auth/callback/google`, which sets the session cookie and forwards to the configured `callbackURL` (the `/me` page). Failures return to `errorCallbackURL` with `?error=...&error_description=...`. The provider is registered only when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.

1. Client authenticates through Better Auth mounted in Express; the session is an httpOnly cookie.
2. The browser calls `GET /auth/token` with that cookie to receive a short-lived JWT (15 minutes, RS256). The JWT is kept in memory only and re-fetched after a reload or a 401.
3. Client sends the JWT as `Authorization: Bearer …` on protected requests. A valid cookie is also accepted by the API for non-browser clients.
4. Express fetches/caches JWKS from `/auth/jwks`, matches `kid`, verifies the RS256 signature, and validates `exp`, `nbf`, `iss` and `aud`.
5. Express loads the application `users` document by `authUserId`, requires `status: active`, and uses its `role` for authorization. Blocked (`suspended`) accounts are denied every protected request, including purchase, seller, upload, download, and dashboard actions; signed local download links also recheck account status. Token role claims are never trusted.
6. Services additionally scope queries by the authenticated application user id (ownership).

Auth-specific errors: `401 UNAUTHORIZED`, `401 INVALID_TOKEN`, `401 TOKEN_EXPIRED`, `403 FORBIDDEN`, `403 ACCOUNT_BLOCKED` and `403 OWNERSHIP_VIOLATION`.

## Public catalog (implemented)

`GET /products` accepts the `productQuerySchema` fields: `q` (title/short description/tags), `category` (slug), `minPrice`, `maxPrice` (integer cents), `minRating` (1–5), `fileType` (`zip`/`pdf`/`epub`/`text`/`other`, mapped to `digitalAsset.mimeType`), `tags` (csv), `sort` (`price_asc`, `price_desc`, `newest`, `rating`, `bestseller`), `page`, `limit`. Filters can be combined; all sorting, counting and pagination happen in MongoDB using the compound public indexes. It returns `{ items, total, page, limit, totalPages }`. Only `approved` + `isActive` products from `active` sellers are visible; drafts, rejected products and products of suspended sellers are indistinguishable from missing ones. The explore page mirrors every filter in the URL, so a refresh keeps the same results.

`GET /products/:slug` returns a public DTO with seller/category names and verified visible reviews. When a buyer session cookie is present it also sets `isOwned` from paid orders and includes that buyer's `myReview` when present — it never accepts a user id from the client. `GET /products/highlights` powers the homepage carousel sections, `GET /creators` lists approved sellers with derived product counts/ratings, and `GET /reviews` lists the newest verified reviews.

All public DTOs (`packages/shared/src/catalog.ts`) omit internal ids, emails and file keys.

`GET /orders/me` and `GET /orders/:id` return only the authenticated user's own order data. Order details include item snapshots, payment provider and a transaction reference when one exists; transaction references are not payment secrets.

## Product reviews (implemented)

Only an active buyer with a paid order containing the product can create one review for that product. Public review feeds include a review only while its linked order is paid and the order's buyer and product match the review. Buyers can update or delete only their own reviews; seller and admin accounts cannot submit reviews. Product rating totals stay synchronized with visible review changes.

## Management flows (implemented)

**Seller applications:** a buyer submits `storeName`, `description` and `contactEmail`. Resubmission updates the existing pending/rejected document (one per user). Admin approval sets the applicant's role to `seller` and stores the seller profile; rejection keeps an optional reason. Only buyers can submit; only admins can review.

**Product lifecycle:** `draft` → (seller submit) → `pending_review` → (admin) `approved` or `rejected` + reason. Editing price, description or the digital file of an `approved` product returns it to `pending_review`. `DELETE` archives (`isActive: false`). Ownership is enforced in the service for get/update/submit/archive — another seller's product returns `404`, never a `403` that would reveal it exists. Only `approved` + active + active-seller products are public.

**Permissions:** strict, mutually exclusive roles. All role checks happen on the server after JWT/JWKS verification; a client-supplied `role`, `status` or user id is rejected by strict Zod schemas. The integration suite `apps/server/src/routes/management.test.ts` covers the full matrix (cross-role denials, ownership violations, status transitions, rejection reasons, scoped upload tickets, and order-item snapshot durability).

## Payment lifecycle (Stripe, no webhook)

`pending_payment` → `POST /orders/checkout` returns `{ orderId, orderNumber, total, currency, sessionId, checkoutUrl, publishableKey }`; the browser redirects through Stripe.js using the **publishable key** (URL fallback). Stripe redirects to `/checkout/success?session_id=...` (or `/checkout/cancel`).

On the success return, `POST /orders/verify` with `{ sessionId }` asks Express to retrieve the session from Stripe using `STRIPE_SECRET_KEY` and check `status === "complete"`, `payment_status === "paid"`, and that `amount_total`/`currency` match the server-computed order. Only then does an atomic compare-and-set (`pending_payment → paid`, bound to `checkoutSessionId`) establish download entitlement and increment each product's `salesCount` once. No webhook endpoint or `STRIPE_WEBHOOK_SECRET` is used.

- `409 ALREADY_OWNED` when any cart product is already in a paid order; unique sparse `checkoutSessionId`/`paymentIntentId` indexes plus the partial unique `purchaseKey` index (multi-key safe for multi-item carts) prevent duplicate fulfillment under concurrency or replayed verify calls.
- `expired` or `complete`/`unpaid` sessions move the order to `failed` without granting downloads.
- Cancelling leaves `pending_payment` intact so retrying reuses the same order with a renewed Stripe session and refreshed item snapshots (FR-22).

## File upload/download lifecycle

**Profile updates:** `PATCH /api/me` accepts only `displayName` and `avatarUrl` (strict schema); role, status, and ids are rejected. Display name changes are mirrored to Better Auth's user record so the session menu updates as well.

**Upload:** `POST /seller/uploads/sign` validates the file name/MIME type/size, creates a key under `sellers/<sellerId>/`, and returns `{ fileKey, uploadUrl, method: "PUT", expiresIn }`. The seller uploads directly to the configured provider and passes the returned `fileKey` into product create/update. The service rejects any key outside the seller's own prefix. Public images go to Cloudinary; their public URLs may be stored.

**Provider selection:** `STORAGE_PROVIDER=local|r2`, default **`local` in every environment (no R2 account required)**. `local` writes digital files to `LOCAL_STORAGE_DIR` (must be set to a persistent volume in production), never inside `apps/web/public`, and issues HMAC-signed, short-lived URLs on `PUBLIC_API_URL` to `/api/storage/upload` and `/api/storage/download` instead of public paths. Every signed ticket is bound to seller ownership or paid-order entitlement, and tokens are redacted from request logs. `r2` is strictly opt-in (`STORAGE_PROVIDER=r2` plus R2 credentials).

**Download:** `GET /products/:id/download` requires authentication and a **paid order containing the product**; the current role does not matter (a promoted seller keeps access). It returns a short-lived URL from the active provider. The local endpoint rechecks entitlement at read time, streams with `Content-Disposition: attachment` and `Cache-Control: private, no-store`, and has no static/public route. No permanent or public file URL is ever returned.

## Dashboards (implemented)

All `/api/dashboard/*` endpoints require JWKS/session authentication, re-read the live user's `role` and `status`, and scope every MongoDB aggregation pipeline by the authenticated application user id. Client-supplied roles, user ids or statuses are rejected by strict Zod schemas. Commission is `10%` of each paid order item price, computed per item in the aggregation (`$round`), so overview totals and table rows always match to the cent.

| Method | Endpoint              | Access               | Purpose                                                                      |
| ------ | --------------------- | -------------------- | ---------------------------------------------------------------------------- |
| GET    | `/dashboard/overview` | buyer, seller, admin | Role-specific KPI stats, chart series, top products and recent rows          |
| GET    | `/dashboard/orders`   | buyer, seller, admin | Own orders (buyer), orders containing own items (seller), all orders (admin) |
| GET    | `/dashboard/products` | seller, admin        | Own products (seller), all products (admin)                                  |
| GET    | `/dashboard/reviews`  | buyer, seller, admin | Own reviews (buyer), reviews on own products (seller), all reviews (admin)   |
| GET    | `/dashboard/users`    | admin                | All accounts with role/status filters                                        |

**Admin payment verification:** `POST /api/admin/orders/:id/confirm-payment` (admin only) retrieves the order's Checkout Session from Stripe and applies the same paid-status, amount, currency, ownership, and idempotency checks as buyer payment verification. An open or unpaid Stripe session cannot be marked paid by an admin. Successful admin-triggered verification records `adminConfirmedBy`; sales counters increment once. In the admin dashboard, pending rows in the Orders tab expose a **Verify payment** button.

- `/dashboard/overview?range=30d|90d|12m` (default `30d`) uses `$match`, `$unwind`, `$group`, `$lookup`, `$facet` and `$dateToString` pipelines over the six application collections — no hardcoded statistics. Admin gets total sales, commission, seller earnings, orders, total users, new-user series, category revenue and pending moderation counts; seller gets gross sales, commission, net earnings, orders, visible reviews and product-status counts; buyer gets orders placed, total spent, owned products and reviews written.
- Table endpoints accept `q`, `from`, `to` (`YYYY-MM-DD`), `range`, `rating` (1–5), `page` and `limit` (≤50), plus status filters (`status`), and `role` on `/users`. When `from` is absent, `range` filters the table to the same window as the overview. Pagination and totals come from one `$facet` pipeline.
- Browser routes: `/dashboard` redirects by role to `/me/dashboard` (buyer), `/seller/dashboard` (seller) or `/admin/dashboard` (admin). URL query parameters keep tab, range and filters intact on refresh.

## AI recommendations (implemented)

`GET /api/ai/recommendations` (public, no client AI key) returns `{ items, source }` where `source` is `"gemini"` or `"fallback"`.

| Param       | Type            | Notes                                                                    |
| ----------- | --------------- | ------------------------------------------------------------------------ |
| `q`         | string (1–120)  | Optional buyer interest / search intent                                  |
| `productId` | 24-hex ObjectId | Optional product being viewed; used as context and excluded from results |
| `limit`     | integer 1–8     | Default 4                                                                |

Express loads up to 24 **approved, active products from active sellers** plus category names and passes only that public catalog (ids, titles, descriptions, prices, tags, ratings, sales) to Gemini via `GEMINI_API_KEY` (header-based, server-only, redacted from logs; optional `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`). Gemini must return `{ "items": [{ "productId", "reason" }] }` with ids drawn exclusively from that catalog. Every returned id is checked for ObjectId validity, deduplicated, excluded if it is the context product, and re-validated against the live approved-product MongoDB filter before any `ProductSummary` is returned. On provider failure, missing key, timeout, unparseable output or zero valid ids, the API falls back to real best-selling approved products with `source: "fallback"`.

The browser uses one reusable `RecommendationsSection` (`apps/web/src/components/ai/recommendations-section.tsx`) on the homepage and product detail pages, showing loading, empty, error-with-retry states and honestly labeling AI vs bestseller results.

## AI assistant (implemented)

`POST /api/ai/chat` (public, no sign-in, no client AI key) answers **any** question — including "What is PixelMart about?", how buying/selling/moderation/downloads/payments work, catalog discovery, and general knowledge.

| Field     | Type                                               | Notes                                             |
| --------- | -------------------------------------------------- | ------------------------------------------------- |
| `message` | string (1–2000)                                    | The visitor's question                            |
| `history` | `{ role: "user" \| "assistant", content }`[] (≤10) | Optional prior turns; `system` roles are rejected |

Response: `{ data: { answer, source: "gemini" | "fallback", suggestions: RecommendationItem[] } }`.

- Gemini receives a fixed app-facts briefing plus a live public snapshot (counts, active categories, up to 24 approved products — never file keys, emails, or secrets). Conversation history is treated as untrusted text.
- Product references use `[PRODUCT:<id>]` markers; every id is verified against the approved catalog, replaced with the real product title, and attached as a verified `suggestions` card. Forged or hallucinated ids are discarded.
- Strict Zod validation, output sanitization/length cap, and a 30-requests-per-minute in-memory sliding window per client IP (`429 RATE_LIMITED`) protect the key without adding a database collection.
- When Gemini is unavailable or no key is configured, a deterministic grounded guide answers PixelMart/seller/buyer/dashboard/catalog questions from live MongoDB data with `source: "fallback"`.
- UI: `AssistantChat` on the homepage (`HomeAiSearch`) plus a floating **Ask AI** widget (`AssistantWidget`) mounted in the root layout, available on every route.
