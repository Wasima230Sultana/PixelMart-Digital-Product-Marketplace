# Testing Strategy — PixelMart

## Tooling

- **Vitest** for unit and integration tests.
- **Supertest** for API tests (Phase 2+).
- **Playwright** for E2E critical paths (Phase 9).
- **mongodb-memory-server** for repository integration tests (Phase 2+, added when needed).

## Layers

1. **Unit tests** — services and pure helpers: ownership checks, price computation, state transitions, `purchaseKey` construction, JWT claim validation helpers, env validation, error formatting. No external services.
2. **Integration tests** — repositories against a real in-memory MongoDB: unique constraints, partial unique `purchaseKey`, text search, pagination, index behavior.
3. **API tests** — each endpoint's happy path plus 400/401/403/404/409 responses; auth middleware with signed test tokens; Stripe success-return session verification and replay safety; admin payment confirmation idempotency.
4. **Security tests** — tampered/expired JWT, wrong `kid`, cross-user ownership access, client price tampering, payment verification replay, unauthorized download, public sign-up cannot create admin, AI prompt-injection and forged product-id rejection.
5. **E2E**: signup → apply → admin approve → private local upload → create product → admin approve → checkout (Stripe test mode) → payment verification / admin confirmation → download → review → dashboard reflects real numbers.
6. **Frontend** — React Testing Library for critical components; accessibility checks.

## Current coverage (Phases 0–2)

- `packages/shared`: role constants, `purchaseKey` helper, permission matrix invariants.
- `apps/server`: env schema validation and error envelope formatting.
- `apps/server/src/auth/verify.test.ts` (integration, real in-memory MongoDB + live JWKS):
  registration always creates a buyer; duplicate email rejected; Google OAuth authorize URL with trusted callbacks; login/session cookie;
  JWT issued by Better Auth and accepted as a Bearer token; missing/malformed/tampered/`alg: none` tokens;
  expired JWT; forged `role`/`status` claims ignored in favour of MongoDB; client role/status fields rejected;
  suspended accounts blocked on both JWT and cookie paths; session survives repeated "reload" requests;
  JWT re-issued from the cookie after a reload; sign-out and expired sessions rejected; ownership at `/api/me`.
- `apps/server/src/lib/ownership.test.ts`: owner-only access, admin override, entitlement check.
- `apps/server/src/routes/public.test.ts`: categories with real counts, approved-only product listing, search/price/category filters, invalid query rejected, highlights, product detail with seller/category/reviews, hidden drafts and suspended sellers, creators and recent reviews.
- `apps/server/scripts/seed-demo.test.ts`: dev seed creates the sample catalog once, is idempotent, and refuses `NODE_ENV=production`.

Run the authentication suite alone with:

```bash
npm test --workspace apps/server -- src/auth/verify.test.ts
```

## Quality gates

- `npm run typecheck` must pass with zero errors before a phase is complete.
- `npm test` must pass.
- No feature is called complete without a test (AGENTS.md rule 11).
- CI will run typecheck, tests, and build on every pull request.
