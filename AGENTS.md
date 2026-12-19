
# PROJECT: PIXELMART

## Project Overview
Build a production-ready multi-vendor digital marketplace.

## Technology
- Frontend: Next.js App Router, TypeScript
- UI: Tailwind CSS, shadcn/ui
- Animation: Framer Motion
- Backend: Express.js, TypeScript
- Database: MongoDB Native Driver
- Authentication: Better Auth + MongoDB Adapter
- Authorization: Better Auth JWT/JWKS + RBAC
- Payment: Stripe or SSLCommerz
- AI: Gemini API through Express

## Architecture
- Separate client and server applications.
- Use modular backend architecture.
- Follow routes/controllers/services/repositories.
- Keep validation separate.
- Use reusable frontend components.
- Maintain strict TypeScript types.

## Database
Exactly six application collections:
users, products, categories, sellerApplications,
orders, reviews.

Better Auth manages its own authentication data.

Do not introduce additional application collections
without explicit approval.

## Security
- Never hardcode secrets.
- Use environment variables.
- Never trust frontend roles or user IDs.
- Verify JWT signatures using JWKS.
- Check current user status and permissions.
- Enforce ownership in backend services.
- Store digital files privately.
- Verify payment through backend webhooks.
- Prevent duplicate payment fulfillment.

## Quality
- Mobile-first responsive UI.
- Consistent design system.
- Proper loading, empty and error states.
- No hardcoded dashboard statistics.
- Add validation and meaningful error handling.
- Add tests for important operations.
- No broken routes on refresh.
- No TypeScript errors.
- No console errors.

## Development Rules
1. Read the SRS before implementation.
2. Work one phase at a time.
3. Never build the entire application in one step.
4. Explain the implementation before major changes.
5. Do not overwrite working features unnecessarily.
6. Run relevant tests after every feature.
7. Fix errors before proceeding.
8. Never expose API keys or private credentials.
9. Do not create fake data for production dashboards.
10. Ask before changing architecture or dependencies.
11. Do not claim a feature is complete without testing it.
12. Use meaningful Git commits.
13. Keep README and documentation updated.
14. Explain commands in beginner-friendly language.
