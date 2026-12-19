# API Documentation — PixelMart

Base URL: `http://localhost:4000/api`. Health check: `GET /health`.

## Conventions

- Protected endpoints require `Authorization: Bearer <JWT>`.
- Success: `{ "data": ... }`. Failure: `{ "error": { "code": "STRING_CODE", "message": "Human readable", "details"?: ..., "requestId": "..." } }`.
- Validation errors use `400 VALIDATION_ERROR` with field details. Auth `401 UNAUTHORIZED`, forbidden `403 FORBIDDEN`, missing `404 NOT_FOUND`, conflict `409 CONFLICT`/`ALREADY_OWNED`, rate limit `429 RATE_LIMITED`, server `500 INTERNAL_ERROR`.
- Prices are integer USD cents; the client never submits prices, roles, ids, or status.

## Endpoints & permissions

| Method | Endpoint                           | Permission                  | Purpose                               |
| ------ | ---------------------------------- | --------------------------- | ------------------------------------- |
| POST   | `/auth/sign-up/email`              | Public                      | Register (always creates buyer)       |
| POST   | `/auth/sign-in/email`              | Public                      | Log in                                |
| POST   | `/auth/sign-out`                   | Authenticated               | Log out                               |
| GET    | `/auth/get-session`                | Public/Auth                 | Session info                          |
| GET    | `/auth/jwks`                       | Public                      | Public keys for JWT verification      |
| GET    | `/me`                              | Authenticated               | Current profile, role, status         |
| PATCH  | `/me`                              | Authenticated               | Update display name / avatar only     |
| GET    | `/me/owned-products`               | Buyer                       | Ids of paid products (Buy Now gating) |
| POST   | `/seller-applications`             | Buyer, no active app        | Submit application                    |
| GET    | `/seller-applications/me`          | Authenticated owner         | Own application                       |
| GET    | `/seller-applications`             | Admin                       | List with `status` filter             |
| POST   | `/seller-applications/:id/approve` | Admin                       | Approve → role becomes seller         |
| POST   | `/seller-applications/:id/reject`  | Admin                       | Reject + reason                       |
| GET    | `/categories`                      | Public                      | Active categories                     |
| GET    | `/categories/:slug`                | Public                      | Category detail                       |
| POST   | `/categories`                      | Admin                       | Create                                |
| PATCH  | `/categories/:id`                  | Admin                       | Update                                |
| DELETE | `/categories/:id`                  | Admin                       | Deactivate                            |
| GET    | `/products`                        | Public (+ optional buyer)   | Search/filter/sort/paginate           |
| GET    | `/products/:slug`                  | Public or owner             | Detail (+ `isOwned` for buyer)        |
| POST   | `/products`                        | Seller                      | Create draft                          |
| PATCH  | `/products/:id`                    | Seller, **owner**           | Edit (re-review on sensitive fields)  |
| DELETE | `/products/:id`                    | Seller, **owner**           | Soft delete                           |
| POST   | `/products/:id/submit-for-review`  | Seller, **owner**           | → pending_review                      |
| POST   | `/products/:id/approve`            | Admin                       | → approved                            |
| POST   | `/products/:id/reject`             | Admin                       | → rejected + reason                   |
| GET    | `/seller/products`                 | Seller                      | Own products, all statuses            |
| POST   | `/uploads/sign`                    | Seller                      | R2 pre-signed PUT URL                 |
| POST   | `/uploads/confirm`                 | Seller, **owner**           | Store returned `fileKey`              |
| GET    | `/products/:id/download`           | Buyer with paid entitlement | 300s R2 signed GET URL                |
| POST   | `/orders/checkout`                 | Buyer                       | Create/reuse order + Stripe session   |
| GET    | `/orders/me`                       | Buyer                       | Own purchase history                  |
| GET    | `/orders/:id`                      | Owner or Admin              | Order detail                          |
| GET    | `/seller/orders`                   | Seller                      | Own sales                             |
| POST   | `/payments/webhook`                | Stripe signature            | Payment events (raw body)             |
| POST   | `/reviews`                         | Buyer, verified purchase    | Create review                         |
| GET    | `/reviews?productId=`              | Public                      | Visible reviews                       |
| PATCH  | `/reviews/:id`                     | Buyer, **owner**            | Edit own review                       |
| DELETE | `/reviews/:id`                     | Buyer, **owner**            | Delete own review                     |
| POST   | `/reviews/:id/hide`                | Admin                       | Hide review                           |
| GET    | `/ai/recommendations`              | Buyer                       | Gemini recommendations, DB-validated  |
| GET    | `/dashboard/admin`                 | Admin                       | Aggregated platform stats             |
| GET    | `/dashboard/seller`                | Seller                      | Aggregated own stats                  |
| GET    | `/dashboard/buyer`                 | Buyer                       | Aggregated own stats                  |
| GET    | `/health`                          | Public                      | Liveness                              |

## Query contract: `GET /products`

| Param                  | Type          | Notes                                                       |
| ---------------------- | ------------- | ----------------------------------------------------------- |
| `q`                    | string        | Text search on title/description/tags                       |
| `category`             | string        | Category slug                                               |
| `minPrice`, `maxPrice` | integer cents | Range filter                                                |
| `tags`                 | csv           | Match any tag                                               |
| `sort`                 | enum          | `price_asc`, `price_desc`, `newest`, `rating`, `bestseller` |
| `page`                 | integer ≥ 1   | Default 1                                                   |
| `limit`                | integer ≤ 50  | Default 12                                                  |

Response: `{ "data": { "items": ProductSummary[], "total": number, "page": number, "limit": number, "totalPages": number } }`.

## Authentication & JWT verification flow

1. Client authenticates through Better Auth mounted in Express.
2. Better Auth issues a signed JWT and publishes a JWKS endpoint.
3. Client sends the JWT on each protected request.
4. Express fetches/caches JWKS, matches `kid`, verifies RS256 signature, validates claims.
5. Express loads the application `users` document by `authUserId`, requires `status: active`, and uses its `role` for authorization.
6. Services additionally scope queries by the authenticated application user id (ownership).

## Payment lifecycle

`pending_payment` → Stripe Checkout Session → `checkout.session.completed` (signature verified on raw body) → idempotent `paid` transition → ownership established → optional `refunded` revokes ownership. `checkout.session.expired` / failed intents → `failed`. Duplicate fulfillment is prevented by unique `paymentIntentId`/`checkoutSessionId` indexes plus the partial unique `purchaseKey` index.

## File upload/download lifecycle

**Upload:** seller ownership check → short-lived R2 pre-signed `PUT` → direct upload → confirm stores `digitalAsset.fileKey`. Public images go to Cloudinary; their public URLs may be stored.

**Download:** buyer entitlement check (paid order contains product) → 300-second R2 pre-signed `GET` URL. No permanent or public file URL is ever returned.
