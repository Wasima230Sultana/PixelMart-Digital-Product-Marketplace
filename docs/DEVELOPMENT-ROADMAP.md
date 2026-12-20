# Development Roadmap — PixelMart

One phase at a time (AGENTS.md rules 2–3). Each phase includes its backend slice, frontend slice, tests, and doc updates. Do not begin a phase before the previous one is approved.

| Phase                                     | Scope                                                                                                                                          | Exit criteria                                                   |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **0 — Foundation** (in progress)          | npm workspaces, TS configs, env validation, README, ten docs, health check, error/logging infra, shadcn/Tailwind shell                         | `npm run typecheck && npm test` green; SRS exists               |
| **1 — Data layer + auth scaffold + seed** | Six collection schemas and indexes (incl. partial unique `purchaseKey`), repositories, Better Auth wiring, JWKS, users hook, manual admin seed | Tests pass; seed idempotent; no 7th collection                  |
| **2 — Auth & RBAC**                       | JWT middleware, role/ownership middleware, `/me`, login/register UI, 401/403 handling                                                          | Tampered/expired JWT rejected; role read from DB                |
| **3 — Categories & seller applications**  | Admin category CRUD, application submit/approve/reject, role transition, UI                                                                    | Ownership and role-transition tests pass                        |
| **4 — Products & uploads**                | CRUD, approval workflow, search/filter/sort/paginate, Cloudinary/R2 uploads, UI states                                                         | Only approved products public; pagination tests pass            |
| **5 — Orders & payments**                 | Ownership check, checkout reuse, Stripe Checkout, signed webhook, idempotency, purchase history UI                                             | Webhook replay does not double-fulfill; Already Purchased works |
| **6 — Downloads & reviews**               | Entitlement, R2 signed downloads, verified reviews, re-download UI                                                                             | No unauthorized download; unique review enforced                |
| **7 — Dashboards & AI**                   | Real aggregations, Gemini recommendations + fallback                                                                                           | No hardcoded stats; fallback verified                           |
| **8 — UX polish**                         | Loading/empty/error/not-found, accessibility, responsive review, Framer Motion                                                                 | Manual QA checklist passed                                      |
| **9 — Hardening**                         | CI, E2E, security review, performance pass, docs finalize                                                                                      | CI green; E2E critical path passes                              |
| **10 — Deployment**                       | Docker, managed services, monitoring, smoke tests                                                                                              | Production smoke test passed                                    |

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

Phases 0, 1 and 2 are complete (foundation, data layer, auth/RBAC and Google sign-in). The public storefront slice (read-only catalog APIs, homepage, Explore Products, product details) is also implemented with an optional dev-only seed. Seller write endpoints, payments and later phases await approval.
