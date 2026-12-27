# Database Design — PixelMart

## Collection policy

**Exactly six application collections:** `users`, `products`, `categories`, `sellerApplications`, `orders`, `reviews`.

Better Auth owns **separate** authentication collections (`user`, `session`, `account`, `verification`, plus `jwks` for the JWT plugin's signing keys). These are auth infrastructure, not application collections. GridFS is **forbidden** — it would add `fs.files` and `fs.chunks`. Digital files live in Cloudflare R2; public images live in Cloudinary; MongoDB stores identifiers and public image URLs only.

---

## 1. `users` (authoritative role/profile store)

| Field                    | Type                                                     | Notes                                            |
| ------------------------ | -------------------------------------------------------- | ------------------------------------------------ |
| `_id`                    | ObjectId                                                 | Application user id used in all ownership checks |
| `authUserId`             | string                                                   | Better Auth `user.id`; **unique**                |
| `email`                  | string                                                   | **unique**, lowercased                           |
| `displayName`            | string                                                   | From Better Auth name on creation                |
| `avatarUrl?`             | string                                                   | Cloudinary public URL                            |
| `role`                   | `'admin' \| 'seller' \| 'buyer'`                         | Strict, single value, server-controlled          |
| `status`                 | `'active' \| 'suspended' \| 'pending'`                   | Checked on every request                         |
| `sellerProfile?`         | `{ storeName, description?, contactEmail, approvedAt? }` | Embedded, no extra collection                    |
| `createdAt`, `updatedAt` | Date                                                     |                                                  |

Indexes: `authUserId` (unique), `email` (unique), `{ role: 1, status: 1 }`.

## 2. `categories`

| Field                                                                                                                           | Type     |
| ------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `_id`                                                                                                                           | ObjectId |
| `name`, `slug` (unique), `description?`, `parentId?` (self-ref), `imageUrl?` (Cloudinary), `isActive`, `createdAt`, `updatedAt` |

Indexes: `slug` unique, `{ parentId: 1, isActive: 1 }`.

## 3. `products`

| Field                                                       | Type                                                      | Notes                                   |
| ----------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------- |
| `_id`                                                       | ObjectId                                                  |                                         |
| `sellerId`                                                  | ObjectId → users._id                                      | Ownership scope                         |
| `categoryId`                                                | ObjectId → categories._id                                 |                                         |
| `title`, `slug` (unique), `shortDescription`, `description` | string                                                    |                                         |
| `price`                                                     | number                                                    | Integer **cents**, USD                  |
| `currency`                                                  | string                                                    | `'USD'` fixed server-side               |
| `coverImageUrl?`, `galleryImageUrls[]`                      | string                                                    | Cloudinary public URLs                  |
| `tags[]`                                                    | string                                                    |                                         |
| `digitalAsset`                                              | `{ fileKey, fileName, mimeType, sizeBytes }`              | `fileKey` is the **R2 object key only** |
| `status`                                                    | `'draft' \| 'pending_review' \| 'approved' \| 'rejected'` |                                         |
| `rejectionReason?`                                          | string                                                    |                                         |
| `averageRating`, `reviewCount`, `salesCount`                | number                                                    | Derived/updated by services             |
| `isActive`                                                  | boolean                                                   | Soft delete / suspension delist         |
| `createdAt`, `updatedAt`, `publishedAt?`                    | Date                                                      |                                         |

Indexes: `slug` unique; text index `{ title: 'text', description: 'text', tags: 'text' }`; `{ status: 1, isActive: 1, categoryId: 1 }`; `{ sellerId: 1 }`; `{ price: 1 }`; `{ salesCount: -1 }`; `{ averageRating: -1 }`.

## 4. `sellerApplications`

`_id`, `userId` (unique → users._id), `storeName`, `description`, `contactEmail`, `status: 'pending'|'approved'|'rejected'`, `reviewedBy?`, `reviewedAt?`, `rejectionReason?`, `submittedAt`, `createdAt`, `updatedAt`.

Indexes: `userId` unique, `{ status: 1, submittedAt: -1 }`.

## 5. `orders`

| Field                                    | Type                                                        | Notes                                                                   |
| ---------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| `_id`                                    | ObjectId                                                    |                                                                         |
| `orderNumber`                            | string                                                      | Unique, human-readable                                                  |
| `buyerId`                                | ObjectId → users._id                                        | Ownership scope                                                         |
| `items[]`                                | `{ productId, sellerId, title, price, currency, fileName }` | Embedded snapshot                                                       |
| `subtotal`, `total`, `currency`          | number, number, `'USD'`                                     | Server-computed                                                         |
| `status`                                 | `'pending_payment' \| 'paid' \| 'failed' \| 'refunded'`     |                                                                         |
| `paymentProvider`                        | `'stripe'`                                                  |                                                                         |
| `paymentIntentId?`, `checkoutSessionId?` | string                                                      | Unique sparse — payment verification idempotency                        |
| `adminConfirmedBy?`                      | string                                                      | Application user id that initiated Stripe-verified payment confirmation |
| `purchaseKey`                            | string \| string[]                                          | `${buyerId}:${productId}` per item — see below                          |
| `paidAt?`, `createdAt`, `updatedAt`      | Date                                                        |                                                                         |

Indexes:

- `orderNumber` unique
- `paymentIntentId` unique sparse
- `checkoutSessionId` unique sparse
- `{ buyerId: 1, status: 1, 'items.productId': 1 }` — ownership checks
- `{ createdAt: -1 }`
- **Partial unique index** `{ purchaseKey: 1 }` with `partialFilterExpression: { status: 'paid' }` — multikey when an order contains several items, so at most one paid purchase of each product per buyer, including under concurrent verification calls.

## 6. `reviews`

`_id`, `productId` → products._id, `buyerId` → users._id, `orderId` → orders._id, `rating` (1–5), `title?`, `body`, `status: 'visible'|'hidden'`, `createdAt`, `updatedAt`.

Indexes: `{ productId: 1, buyerId: 1 }` **unique** (one review per product per buyer), `{ productId: 1, status: 1 }`.

---

## Relationships

```
users 1──* products          (sellerId)
users 1──* sellerApplications
users 1──* orders            (buyerId)
users 1──* reviews           (buyerId)
categories 1──* products
products 1──* reviews
orders 1──* reviews          (verified purchase)
products *──* orders         (embedded items[])
```

Referential integrity is enforced in the service layer, not by MongoDB.

## Aggregation requirements (no dummy data)

- **Admin:** revenue = `sum(total)` where `status: 'paid'`; order counts by status; new users per day; top products by `salesCount`; revenue by category (unwind `items` → lookup product → group by `categoryId`); pending application/product counts.
- **Seller:** same metrics filtered by `sellerId`.
- **Buyer:** own order count, total spent (paid), distinct owned products, own review count.

All dashboard values are computed from these pipelines; no literals are rendered as statistics.

## Lifecycle notes

- **File upload:** server checks seller ownership → issues R2 pre-signed PUT → client uploads → `/uploads/confirm` stores `digitalAsset.fileKey`.
- **Download:** server checks paid order ownership → issues 300-second R2 pre-signed GET URL. Mongo never stores a download URL.
- **Payment:** order `pending_payment` → Stripe Checkout → verified session retrieval on the success return (no webhook) → idempotent `paid` transition → ownership established.
