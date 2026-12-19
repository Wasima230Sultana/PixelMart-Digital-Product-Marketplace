# Architecture — PixelMart

## Topology

```
apps/web (Next.js App Router)          apps/server (Express, TypeScript)
├─ src/app (routes, layouts)           ├─ src/routes      HTTP routing
├─ components/ui (shadcn/ui)           ├─ src/controllers  request/response mapping
├─ components/features                 ├─ src/services     business rules + ownership
├─ lib/api-client                      ├─ src/repositories Mongo queries
├─ lib/auth-client                     ├─ src/validators   Zod schemas (no role input)
└─ lib/utils                           ├─ src/auth         Better Auth + JWT/JWKS
                                       ├─ src/payments     Stripe + webhook
packages/shared                         ├─ src/storage      Cloudinary + R2 adapters
├─ collection/domain types              ├─ src/ai           Gemini client
├─ Zod input schemas                    ├─ src/config       validated env
└─ role/permission/error constants      ├─ src/middleware   requestId, error handler
                                       └─ scripts/seed-admin.ts
```

`packages/shared` is imported by both apps. Only the server holds secrets and talks to MongoDB, Stripe, R2, Cloudinary, and Gemini.

## Request flow (protected route)

```
Client JWT → authMiddleware (JWKS verify + claims + DB user status/role)
           → authorize(...roles)
           → validate (Zod)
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

| Data                      | Store                             | Mongo value            |
| ------------------------- | --------------------------------- | ---------------------- |
| Auth credentials/sessions | Better Auth collections (MongoDB) | `authUserId` reference |
| Profiles/roles            | `users`                           | authoritative document |
| Public images             | Cloudinary                        | public URL             |
| Digital product files     | **Private Cloudflare R2 bucket**  | object key only        |
| Downloads                 | R2 pre-signed URL, 300s TTL       | nothing stored         |

## State machines

- **Seller application:** `pending → approved | rejected` (resubmission updates existing doc).
- **Product:** `draft → pending_review → approved | rejected`; approved edits of price/description/asset return to `pending_review`.
- **Order:** `pending_payment → paid | failed`; `paid → refunded`.

## Key integration choices

- **Better Auth in Express** with MongoDB adapter and a `databaseHooks.user.create.after` hook that creates the app `users` doc with `role: buyer`.
- **JWT/JWKS** enabled through Better Auth's JWT plugin; the Express verifier caches JWKS and supports key rotation.
- **Stripe Checkout** with a webhook that verifies signatures against the raw body and uses DB uniqueness for idempotency.
- **Gemini** called server-side; outputs are validated against real approved products before being returned, with a best-selling fallback.

## Deployment shape

Two containers (web, server), managed MongoDB, private R2 bucket, Cloudinary, Stripe webhook endpoint. The server is stateless and horizontally scalable. See `DEPLOYMENT.md`.
