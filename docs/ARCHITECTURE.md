# Architecture — PixelMart

## Topology

```
apps/web (Next.js App Router)          apps/server (Express, TypeScript)
├─ src/app (routes, layouts)           ├─ src/routes      HTTP routing
├─ components/ui (shadcn/ui)           ├─ src/controllers  request/response mapping
├─ components/features                 ├─ src/services     business rules + ownership
├─ lib/api-client                      ├─ src/repositories Mongo queries
├─ lib/auth-client                     ├─ packages/shared  Zod schemas (no role input)
└─ lib/utils                           ├─ src/auth         Better Auth + JWT/JWKS
                                       ├─ src/lib          Stripe REST, Gemini REST, local/R2 storage
                                       ├─ src/config       validated env + startup assertions
                                       ├─ src/middleware   requestId, error handler
                                       └─ scripts/seed-admin.ts, seed-demo.ts
packages/shared
├─ domain types & DTOs
├─ Zod input schemas
└─ role/permission/error constants
```

`packages/shared` is imported by both apps. Only the server holds secrets and talks to MongoDB, Stripe, Gemini, and (optionally) Cloudinary/R2.

The browser sends API and Better Auth requests to the website origin. Next.js rewrites `/api/*` and `/health` to Express using the server-only `API_UPSTREAM_URL`, keeping the session cookie first-party on mobile browsers.

## Request flow (protected route)

```
Client JWT → verifyToken (JWKS verify + claims + live DB user status/role)
           → verifyRole / verifyPermission
           → validate (Zod strict allowlist)
           → controller → service (ownership + state machine)
           → repository (indexed Mongo query)
           → centralized error handler
```

## Trust model

- Client never supplies user id, role, status, prices, currency, or product state.
- Role and status are read from `users` on every request, never trusted from the token.
- Ownership is enforced in services by scoping queries with the authenticated application user id.
- Admin actions still go through the same service methods with explicit role checks.

## Storage separation

| Data                      | Store                                                 | Mongo value            |
| ------------------------- | ----------------------------------------------------- | ---------------------- |
| Auth credentials/sessions | Better Auth collections (MongoDB)                     | `authUserId` reference |
| Profiles/roles            | `users`                                               | authoritative document |
| Public images             | Cloudinary (optional)                                 | public URL             |
| Digital product files     | **Private local disk (default)** or opt-in private R2 | object key only        |
| Downloads                 | HMAC-signed API URL, 300s TTL                         | nothing stored         |

Private local files live in `LOCAL_STORAGE_DIR` (a persistent volume in production) outside `apps/web/public`, are served only by `/api/storage/download` after rechecking a paid order, and are never exposed as static files.

## State machines

- **Seller application:** `pending → approved | rejected` (resubmission updates existing doc).
- **Product:** `draft → pending_review → approved | rejected`; approved edits of price/description/asset return to `pending_review`.
- **Order:** `pending_payment → paid | failed`; `paid → refunded`.

## Key integration choices

- **Better Auth in Express** with MongoDB adapter and a `databaseHooks.user.create.after` hook that creates the app `users` doc with `role: buyer`.
- **Same-origin API proxy:** browser requests stay on the Next.js origin and are rewritten to Express; `BETTER_AUTH_URL`, `APP_URL`, and `PUBLIC_API_URL` use the web origin.
- **JWT/JWKS** enabled through Better Auth's JWT plugin; Express verifies RS256 tokens against JWKS and re-reads role/status from MongoDB.
- **Stripe Checkout, no webhook:** success return calls `POST /api/orders/verify`; Express retrieves the Checkout Session with the secret key, checks paid/amount/currency/ownership and performs an atomic `pending_payment → paid` transition. Unique indexes prevent duplicate fulfillment.
- **Gemini** called server-side for recommendations and the general AI assistant; catalog data only, validated product IDs, grounded fallback responses, no browser API key.
- **Strict production config:** explicit HTTPS `APP_URL`/`BETTER_AUTH_URL`/`PUBLIC_API_URL`, no wildcard CORS with credentials, required secrets, and explicit `LOCAL_STORAGE_DIR` (or R2 credentials if opted in), asserted at startup.

## Deployment shape

Two apps (Next.js web, Express API), managed MongoDB, Stripe (no webhook), Gemini, and a **persistent private volume for digital files** (no R2 required). Cloudinary is optional for public images. The API can run statelessly only when `STORAGE_PROVIDER=r2`; with the default `local` provider, all API instances share the same mounted private volume or a single instance is used. See `DEPLOYMENT.md`.
