# Security Design — PixelMart

## Authentication flow

1. Registration/login is handled by Better Auth mounted in Express, using its MongoDB adapter and its own auth collections.
2. The `databaseHooks.user.create.after` hook creates an application `users` document with `role: 'buyer'`.
3. Better Auth (JWT plugin) issues a signed JWT and exposes a JWKS endpoint at `/api/auth/jwks`. Signing is explicitly pinned to **RS256** (the plugin default is EdDSA); `iss` is `BETTER_AUTH_URL`, `aud` is `APP_URL`, tokens expire in 15 minutes. Keys rotate every 30 days with a 7-day grace period and live in a Better Auth-managed `jwks` collection.
4. The client sends the JWT as a Bearer token on protected requests.

## JWT verification flow

1. Fetch JWKS (cached; refresh on unknown `kid`).
2. Allowlist algorithms (RS256); reject `none` and asymmetric/symmetric confusion.
3. Verify signature with the public key matching `kid`.
4. Validate `exp`, `nbf`, `iss`, `aud`.
5. Extract `authUserId`, load `users` by it, require `status: active`.
6. Use the **database role** for authorization — token role claims are never authoritative.

## Role & ownership rules

- Exactly three roles: `admin`, `seller`, `buyer`; strictly single-purpose (buyer only buys).
- Buyer: buy/download/review. Seller: own products only. Admin: moderation and dashboards only.
- Ownership is enforced in services: products scoped by `sellerId`, orders/reviews by `buyerId`; admin bypass only via explicit role checks.
- Public endpoints never accept `role`, `status`, or user ids. Zod schemas exclude these fields.
- Suspended users are blocked at middleware; suspension delists a seller's products.

## Admin seed security

- Script `apps/server/scripts/seed-admin.ts`, run **manually** with `npm run seed:admin`.
- Credentials come only from `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` environment variables.
- Creation uses Better Auth's supported server API (`auth.api.signUpEmail`), never a public endpoint.
- Idempotent: if the email is already an admin → no-op; if it is a non-admin → abort (no silent promotion); existing admin passwords are never overwritten.
- No Better Auth admin plugin is exposed to the client; no password is logged or placed in frontend code.

## Payment security (Stripe, no webhook)

- All prices/currency computed server-side from MongoDB; client-supplied prices ignored (`checkoutSchema` accepts `productIds` only).
- `STRIPE_SECRET_KEY` stays on the server; only the public `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is returned to the browser for Stripe.js redirect.
- `POST /orders/verify` retrieves the Checkout Session directly from Stripe with the secret key, requires an authenticated buyer who owns the order bound to that `checkoutSessionId`, and verifies `status=complete`, `payment_status=paid`, `amount_total` and `currency` before fulfillment.
- Fulfillment is a compare-and-set transition (`pending_payment → paid`) guarded by unique sparse `paymentIntentId`/`checkoutSessionId` indexes and the partial unique `purchaseKey` index (multi-key for cart orders). Replayed verification is a no-op; duplicated purchases are blocked, never double-fulfilled.
- Downloads remain gated by paid orders via `GET /products/:id/download`; unpaid, expired or failed orders never unlock files.

## File security (no R2 required)

- Digital files: **private local disk by default** (`LOCAL_STORAGE_DIR`, outside `apps/web/public`) with HMAC-signed, 300-second `/api/storage/upload` and `/api/storage/download` URLs; Cloudflare R2 is strictly opt-in via `STORAGE_PROVIDER=r2`.
- Signed URLs are built from `PUBLIC_API_URL`, bound to a seller-owned key prefix (upload) or buyer id + product id (download), and verified with HMAC before any bytes are read or written. Tokens are redacted from logs.
- MongoDB stores only object keys; no public/permanent file URL is stored or returned.
- The download endpoint rechecks `orders.hasPaidOrder(buyerId, productId)` at read time and streams with `Content-Disposition: attachment` and `Cache-Control: private, no-store`.
- Public images use Cloudinary (optional); only their public URLs are stored.
- Uploads validate MIME type and size; signed URL endpoints require an authenticated, authorized seller/buyer.

## Production configuration & CORS

- `assertProductionConfig()` runs at API startup: requires `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, and `LOCAL_STORAGE_DIR` (or R2 credentials if `STORAGE_PROVIDER=r2`); requires HTTPS for non-local public URLs.
- `CORS_ORIGIN` is a comma-separated list of explicit `http(s)` origins; wildcards are rejected when `credentials: true`. `trustedOrigins` in Better Auth is derived from the same list plus `APP_URL`.
- The browser uses the same-origin Next.js `/api/*` proxy, so auth cookies remain first-party and `COOKIE_CROSS_SITE` stays `false`. `APP_URL` is the web origin/JWT audience; `BETTER_AUTH_URL` is the same web origin/JWT issuer and serves Better Auth and JWKS through the proxy.
- `API_UPSTREAM_URL` is server-only and points Next.js to Express. `PUBLIC_API_URL` is the web origin used for signed links through the proxy. No secret uses the `NEXT_PUBLIC_` prefix.

## Threat mitigations

| Threat                                 | Mitigation                                                               |
| -------------------------------------- | ------------------------------------------------------------------------ |
| NoSQL injection                        | Reject `$`-prefixed keys from client input; use typed query builders     |
| Mass assignment                        | Zod schemas with explicit allowlists; no role/status inputs              |
| JWT forgery / algorithm confusion      | JWKS verification, RS256 allowlist, claim validation                     |
| Payment replay / duplicate fulfillment | Stripe session retrieval + idempotent CAS transition + unique indexes    |
| Duplicate purchase                     | Ownership check at checkout + partial unique `purchaseKey` index         |
| Unauthorized download                  | Entitlement check against paid orders before signing and at read time    |
| Credential leakage                     | Env-only secrets, no `NEXT_PUBLIC_` secrets, no logging of secrets       |
| Brute force / AI abuse                 | Rate limiting on AI chat (30 req/min/IP); no new DB collection           |
| Prompt injection in AI assistant       | Fixed server-side instructions, untrusted history, validated product ids |
| XSS/CSRF                               | React escaping, strict CORS allowlist, httpOnly cookies                  |

## Error handling strategy

Centralized error handler returns a consistent shape with a `requestId`. Known errors map to 400/401/403/404/409/429; unexpected errors return a generic 500 without stack traces. Zod failures return field-level details. All server errors are logged structurally.
