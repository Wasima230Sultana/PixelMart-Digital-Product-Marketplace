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
- `STRIPE_SECRET_KEY` stays on the server; only the public `STRIPE_PUBLISHABLE_KEY` is returned to the browser for Stripe.js redirect.
- `POST /orders/verify` retrieves the Checkout Session directly from Stripe with the secret key, requires an authenticated buyer who owns the order bound to that `checkoutSessionId`, and verifies `status=complete`, `payment_status=paid`, `amount_total` and `currency` before fulfillment.
- Fulfillment is a compare-and-set transition (`pending_payment → paid`) guarded by unique sparse `paymentIntentId`/`checkoutSessionId` indexes and the partial unique `purchaseKey` index (multi-key for cart orders). Replayed verification is a no-op; duplicated purchases are blocked, never double-fulfilled.
- Downloads remain gated by paid orders via `GET /products/:id/download`; unpaid, expired or failed orders never unlock files.

## File security

- Digital files: private R2 bucket; pre-signed PUT for upload and 300-second pre-signed GET for download.
- MongoDB stores only object keys; no public/permanent file URL is stored or returned.
- Public images use Cloudinary; only their public URLs are stored.
- Uploads validate MIME type and size; signed URL endpoints require an authenticated, authorized seller/buyer.

## Threat mitigations

| Threat                            | Mitigation                                                               |
| --------------------------------- | ------------------------------------------------------------------------ |
| NoSQL injection                   | Reject `$`-prefixed keys from client input; use typed query builders     |
| Mass assignment                   | Zod schemas with explicit allowlists; no role/status inputs              |
| JWT forgery / algorithm confusion | JWKS verification, RS256 allowlist, claim validation                     |
| Webhook replay                    | Signature verification + idempotent state transitions + unique indexes   |
| Duplicate purchase                | Ownership check at checkout and webhook + partial unique index           |
| Unauthorized download             | Entitlement check against paid orders before signing                     |
| Credential leakage                | Env-only secrets, no `NEXT_PUBLIC_` secrets, no logging of secrets       |
| Brute force                       | Rate limiting on auth, checkout, and AI endpoints                        |
| XSS/CSRF                          | React escaping, strict CORS allowlist, CSRF strategy for any cookie mode |

## Error handling strategy

Centralized error handler returns a consistent shape with a `requestId`. Known errors map to 400/401/403/404/409/429; unexpected errors return a generic 500 without stack traces. Zod failures return field-level details. All server errors are logged structurally.
