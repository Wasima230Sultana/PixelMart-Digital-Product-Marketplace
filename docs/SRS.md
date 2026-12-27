# Software Requirements Specification — PixelMart

**Version:** 1.0 (decisions locked)  
**Last updated:** 2026-12-19  
**Status:** Approved for phased implementation

---

## 1. Purpose

PixelMart is a production-ready, multi-vendor marketplace for **digital products** (downloadable software, templates, media, documents). It separates a Next.js web client from an Express API and enforces all trust decisions on the server.

## 2. Scope

| In scope                                           | Out of scope (v1)                  |
| -------------------------------------------------- | ---------------------------------- |
| Buyer discovery, purchase, download, review        | Physical goods / shipping          |
| Seller onboarding and product management           | Messaging / chat between users     |
| Admin moderation of applications and products      | Multi-currency (USD only)          |
| Secure auth, RBAC, payments, file-delivery status | Seller payouts / commission ledger |
| Dynamic dashboards and AI recommendations          | Public user profiles               |

## 3. Actors — exactly three roles

Roles are **strict and mutually exclusive**. Each account has exactly one role and that role determines its capabilities.

| Role       | Capabilities                                                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Buyer**  | Browse/search products, purchase, download owned products, review purchased products, view own orders                                                          |
| **Seller** | Apply to sell, create/manage own products, submit products for approval, view own sales dashboard. **Cannot buy, download, or review.**                        |
| **Admin**  | Approve/reject seller applications and products, manage categories, hide reviews, suspend users, view platform dashboard. **Cannot buy, download, or review.** |

> **Assumption A1 (approved by silence):** When a buyer is promoted to seller, existing paid orders remain downloadable by that account because entitlement is bound to **order ownership**, not current role. The _purchase_ action itself is still blocked for non-buyers.

## 4. Functional summary

See `FUNCTIONAL-REQUIREMENTS.md` for numbered, testable requirements.

## 5. Non-functional summary

See `NON-FUNCTIONAL-REQUIREMENTS.md` for performance, security, reliability, and maintainability targets.

## 6. Constraints (non-negotiable, from AGENTS.md)

1. **Exactly six application collections:** `users`, `products`, `categories`, `sellerApplications`, `orders`, `reviews`.
2. Better Auth manages its own authentication collections separately (`user`, `session`, `account`, `verification`).
3. No additional application collections without explicit approval.
4. Never trust frontend roles or user IDs; verify JWT signatures via JWKS; check current DB status/permissions.
5. Enforce ownership in backend services.
6. When file delivery storage is not configured, seller products must retain file metadata and authorized buyers must receive a clear unavailable-download message; verify payments on the server via the Stripe API on the success return (no webhook); allow admin confirmation for pending payments; prevent duplicate fulfillment.
7. No hardcoded dashboard statistics — all values come from aggregations.
8. Secrets only via environment variables.
9. Strict TypeScript, no console errors, no broken routes on refresh.
10. One phase at a time; tests after every feature.

## 7. Locked technology decisions

| Concern       | Decision                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Client        | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion                                            |
| Server        | Express.js, TypeScript, modular routes/controllers/services/repositories                                          |
| Database      | MongoDB Native Driver (no ODM)                                                                                    |
| Auth          | Better Auth + MongoDB adapter, JWT/JWKS verification, role from application DB                                    |
| Payment       | **Stripe**, Checkout with publishable + secret keys and session verification on return (no webhook), **USD** only |
| Public images | **Cloudinary** (public URLs stored in Mongo)                                                                      |
| Digital files | **Metadata only until private file delivery is configured** (no local disk or R2 upload/download in the current implementation) |
| AI            | Gemini API called only from Express                                                                               |

## 8. Key definitions

- **Owned product:** a product present in a `paid` order for the current account. Repeat purchase is blocked.
- **Approved product:** `products.status === 'approved'` and `isActive === true` and seller `status === 'active'`. Only approved products are publicly visible or purchasable.
- **Verified review:** a review whose `buyerId` matches a buyer with a `paid` order containing that `productId`.

## 9. Assumptions & open decisions

- **A2:** Refunded orders revoke ownership, allowing repurchase (supported by the partial unique `purchaseKey` index).
- **A3:** Reviews created while the author was a buyer remain visible after a role change; new reviews require the buyer role.
- **A4:** R2 signed download URLs expire after 300 seconds.
- Currency is fixed to `USD`; prices are integer minor units (cents).
