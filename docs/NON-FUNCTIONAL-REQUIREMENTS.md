# Non-Functional Requirements — PixelMart

| ID     | Category        | Requirement                                                                                                                      |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| NFR-01 | Security        | Verify JWT signatures using JWKS (RS256 allowlist), validate `iss`, `aud`, `exp`, `nbf`, and cache keys with rotation support.   |
| NFR-02 | Security        | Re-read `role` and `status` from the application DB on every protected request; never trust token claims as authority.           |
| NFR-03 | Security        | Enforce ownership in services, scoped by the authenticated user id; admin bypass only through explicit role checks.              |
| NFR-04 | Security        | Validate Stripe webhook signatures against raw body; process events idempotently; prevent duplicate fulfillment.                 |
| NFR-05 | Security        | Digital files stay in a private R2 bucket; only short-lived signed URLs are returned; Mongo stores keys, never public file URLs. |
| NFR-06 | Security        | No secrets in source control or frontend bundles; env vars validated at startup; no secret logged.                               |
| NFR-07 | Security        | Rate-limit auth, checkout, and AI endpoints; reject `$`-prefixed keys from client input to prevent NoSQL injection.              |
| NFR-08 | Performance     | Product listing p95 < 300 ms with indexed queries and capped `limit` (≤ 50).                                                     |
| NFR-09 | Performance     | Cache JWKS and optional short-TTL aggregation results.                                                                           |
| NFR-10 | Scalability     | Express is stateless; sessions/data live in MongoDB; files live in R2/Cloudinary.                                                |
| NFR-11 | Correctness     | Strict TypeScript; Zod validation at all boundaries; atomic state transitions via compare-and-set.                               |
| NFR-12 | Reliability     | Structured logs with `requestId`; generic 5xx messages; graceful Gemini fallback.                                                |
| NFR-13 | Usability       | Mobile-first, accessible shadcn/ui components, clear validation errors, meaningful empty/error states.                           |
| NFR-14 | Maintainability | routes → controllers → services → repositories separation; shared types; no duplicated business rules.                           |
| NFR-15 | Testability     | Unit, integration, API, E2E, and security tests; CI gates on typecheck, lint, and tests.                                         |
| NFR-16 | Observability   | `/health` liveness endpoint, error rate and webhook failure alerting.                                                            |
| NFR-17 | Compliance      | Exactly six application collections; no dummy dashboard data; one phase at a time.                                               |

## Quality gates (definition of done for each phase)

1. `npm run typecheck` passes with zero errors.
2. `npm test` passes.
3. No feature claimed complete without a passing test covering it.
4. No secret or credential appears in tracked files or frontend code.
5. Relevant docs updated in the same change.
