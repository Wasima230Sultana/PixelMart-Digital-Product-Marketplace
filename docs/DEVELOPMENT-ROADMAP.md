# Development Roadmap — PixelMart

One phase at a time (AGENTS.md rules 2–3). Each phase includes its backend slice, frontend slice, tests, and doc updates. Do not begin a phase before the previous one is approved.

| Phase                                     | Scope                                                                                                                                                       | Exit criteria                                                        |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **0 — Foundation** (in progress)          | npm workspaces, TS configs, env validation, README, ten docs, health check, error/logging infra, shadcn/Tailwind shell                                      | `npm run typecheck && npm test` green; SRS exists                    |
| **1 — Data layer + auth scaffold + seed** | Six collection schemas and indexes (incl. partial unique `purchaseKey`), repositories, Better Auth wiring, JWKS, users hook, manual admin seed              | Tests pass; seed idempotent; no 7th collection                       |
| **2 — Auth & RBAC**                       | JWT middleware, role/ownership middleware, `/me`, login/register UI, 401/403 handling                                                                       | Tampered/expired JWT rejected; role read from DB                     |
| **3 — Categories & seller applications**  | Admin category CRUD, application submit/approve/reject, role transition, UI                                                                                 | Ownership and role-transition tests pass                             |
| **4 — Products & uploads**                | CRUD, approval workflow, search/filter/sort/paginate, Cloudinary/R2 uploads, UI states                                                                      | Only approved products public; pagination tests pass                 |
| **5 — Orders & payments**                 | Ownership check, checkout reuse, Stripe Checkout (publishable/secret keys, verified session retrieval instead of webhook), idempotency, purchase history UI | Verification replay does not double-fulfill; Already Purchased works |
| **6 — Downloads & reviews**               | Entitlement, R2 signed downloads, verified reviews, re-download UI                                                                                          | No unauthorized download; unique review enforced                     |
| **7 — Dashboards & AI**                   | Real aggregations, Gemini recommendations + fallback                                                                                                        | No hardcoded stats; fallback verified                                |
| **8 — UX polish**                         | Loading/empty/error/not-found, accessibility, responsive review, Framer Motion                                                                              | Manual QA checklist passed                                           |
| **9 — Hardening**                         | CI, E2E, security review, performance pass, docs finalize                                                                                                   | CI green; E2E critical path passes                                   |
| **10 — Deployment**                       | Direct Node.js hosting (Railway/Render) with persistent local storage, managed MongoDB, monitoring, smoke tests                                             | Production smoke test passed                                         |

## Dependencies between features

```
Auth + users (Phase 2)
 ├── RBAC / ownership ──► all protected endpoints
 ├── Categories ──► Products
 ├── Seller application approval ──► Seller product creation
 │        └── Product approval ──► Purchase ──► Orders/Payment
 │                                      ├──► Entitlement ──► Downloads
 │                                      ├──► Reviews (verified purchase)
 │                                      └──► Dashboard revenue
 ├── Products ──► Search/filter/sort/paginate and AI input
 └── Products + Orders + Users ──► Aggregations and recommendations
```

## Current position

Phases 0–5 are complete (foundation, data layer, auth/RBAC, categories, seller applications, products, uploads, storefront, moderation, buyer cart and Stripe Checkout with verified fulfillment). Phase 7 is implemented: buyer, seller and admin dashboards with MongoDB aggregations, charts, filters and role/ownership-scoped tables, plus Gemini AI recommendations validated against approved MongoDB products with a bestseller fallback and integration tests. Review creation/moderation, hardening and deployment await approval.
