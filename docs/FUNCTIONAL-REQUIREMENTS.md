# Functional Requirements — PixelMart

Each requirement has an ID, is testable, and is mapped to the phase in which it is delivered.

---

## 1. Authentication & identity

| ID    | Requirement                                                                                                                                        | Phase |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-01 | Users register and log in through Better Auth (email/password).                                                                                    | 2     |
| FR-02 | On successful registration, a `users` document is created with `role: 'buyer'`, `status: 'active'`, keyed by the Better Auth user id.              | 2     |
| FR-03 | Every protected request supplies a JWT verified against JWKS; the server re-reads the current application user's `role` and `status` from MongoDB. | 2     |
| FR-04 | A suspended user is denied all protected resources and cannot purchase.                                                                            | 2     |
| FR-05 | No public endpoint accepts a `role`, `status`, or user id from the client.                                                                         | 2     |
| FR-06 | Public sign-up can only create buyers. Admin creation happens exclusively through the manual seed script.                                          | 1     |

## 2. Seller onboarding

| ID    | Requirement                                                                                                       | Phase |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ----- |
| FR-07 | A buyer with no active application may submit one seller application.                                             | 3     |
| FR-08 | Resubmission updates the existing pending/rejected application instead of creating a duplicate.                   | 3     |
| FR-09 | Admin approves or rejects an application with an optional reason. Approval sets the applicant's role to `seller`. | 3     |
| FR-10 | Only an approved, active seller can create products.                                                              | 3     |

## 3. Products & discovery

| ID    | Requirement                                                                                                                                                                                     | Phase |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-11 | A seller can create, edit, and soft-delete only their own products.                                                                                                                             | 4     |
| FR-12 | A new product starts as `draft`; the seller submits it for review → `pending_review`.                                                                                                           | 4     |
| FR-13 | Admin approves (`approved`) or rejects (`rejected` + reason) a submitted product. Only approved products are public.                                                                            | 4     |
| FR-14 | Editing price, description, or digital asset of an approved product returns it to `pending_review`.                                                                                             | 4     |
| FR-15 | Public listing supports `q` (text), `category`, `minPrice`, `maxPrice`, `tags`, `sort` (`price_asc`, `price_desc`, `newest`, `rating`, `bestseller`), `page`, `limit` and returns total counts. | 4     |
| FR-16 | Product detail shows rating and review count derived from `reviews`, plus `isOwned` for an authenticated buyer.                                                                                 | 4     |
| FR-17 | Categories are managed by admin and support a self-referencing parent for hierarchy.                                                                                                            | 3     |
| FR-18 | Sellers upload digital files via a server-issued, short-lived R2 pre-signed PUT URL; public images go to Cloudinary. Mongo stores keys/URLs only.                                               | 4     |

## 4. Orders, payments & ownership

| ID    | Requirement                                                                                                                                                               | Phase |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-19 | Only a buyer can initiate checkout. All prices and currency (USD) are computed server-side.                                                                               | 5     |
| FR-20 | Checkout creates an order in `pending_payment` and returns a Stripe Checkout URL.                                                                                         | 5     |
| FR-21 | Before checkout, the backend checks ownership. A paid order containing the product yields `409 ALREADY_OWNED`.                                                            | 5     |
| FR-22 | An existing `pending_payment` order for the same buyer+product is reused (session renewed) so abandoned checkouts do not block retries.                                   | 5     |
| FR-23 | Stripe `checkout.session.completed` is accepted only after signature verification against the raw request body; fulfillment is idempotent.                                | 5     |
| FR-24 | A unique partial index on `orders.purchaseKey` for `status: 'paid'` prevents two paid purchases of the same product by the same buyer, closing concurrent-checkout races. | 1/5   |
| FR-25 | Failed/expired payments move the order to `failed`. Refunds move it to `refunded` and revoke ownership.                                                                   | 5     |
| FR-26 | Product cards/detail show **Already Purchased** and disable Buy Now for owned products.                                                                                   | 5     |
| FR-27 | Download is allowed for paid orders containing the product; re-download from purchase history is allowed.                                                                 | 6     |

## 5. Reviews

| ID    | Requirement                                                                                                  | Phase |
| ----- | ------------------------------------------------------------------------------------------------------------ | ----- |
| FR-28 | Only a buyer with a paid order containing the product can create a review; one review per product per buyer. | 6     |
| FR-29 | Buyer can edit/delete only their own reviews; admin hides reviews with a required reason shown to the author. | 6     |
| FR-30 | Product rating/review counts are updated from visible reviews.                                               | 6     |

## 6. Dashboards & AI

| ID    | Requirement                                                                                                                            | Phase |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| FR-31 | Admin, seller, and buyer dashboards show only real values computed from MongoDB aggregations. No hardcoded or dummy statistics.        | 7     |
| FR-32 | AI recommendations call Gemini from Express, map results to real approved products, and fall back to best-selling products on failure. | 7     |

## 7. UX & delivery

| ID    | Requirement                                                                                             | Phase |
| ----- | ------------------------------------------------------------------------------------------------------- | ----- |
| FR-33 | Every data view provides loading, empty, error, and not-found states.                                   | 8     |
| FR-34 | Mobile-first responsive layout with a consistent shadcn/ui design system and Framer Motion transitions. | 8     |
| FR-35 | Dynamic routes refresh without 404s.                                                                    | 8     |
| FR-36 | Important operations have automated tests; no feature is called complete without passing tests.         | all   |
| FR-37 | README and API documentation stay current.                                                              | all   |
