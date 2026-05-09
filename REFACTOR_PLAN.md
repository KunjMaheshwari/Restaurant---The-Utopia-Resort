# Refactor Plan

This plan transforms the project from prototype to production-grade platform incrementally. It avoids a rewrite and prioritizes changes that reduce security risk, protect business behavior, and make future changes testable.

## Goals

- Replace custom JWT auth with Clerk.
- Remove Stripe completely.
- Make COD the only payment flow.
- Protect all admin operations.
- Move business rules out of controllers/components.
- Add validation, error handling, and tests around critical flows.
- Preserve existing customer, cart, order, and admin business behavior unless explicitly changed.

## Non-Goals

- No microservices.
- No database replacement.
- No TypeScript rewrite in the first refactor wave.
- No UI redesign unless required by auth/payment changes.
- No large monorepo tooling migration before the core security issues are fixed.

## Refactor Strategy

Work in small, reversible phases. Each phase should leave the app runnable and easier to test than before.

Recommended rule:

- One behavioral change per PR.
- Add or update tests for every business rule moved.
- Keep legacy endpoints temporarily only when needed for migration.
- Remove dead code after consumers have moved.

## Phase 0: Safety Baseline

Purpose: establish a known baseline before refactoring.

Tasks:

- Add root documentation for current and target architecture.
- Record current API behavior in tests or API examples before changing it.
- Add `.env.example` files without committing real secrets.
- Confirm `.env` is ignored in each app.
- Add root-level setup instructions for running all three apps.
- Run dependency install/build/lint for each app and capture failures.

Acceptance criteria:

- Project can be installed and run locally from documented commands.
- No application behavior has changed.
- Secrets are documented as environment variables, not source constants.

## Phase 1: Backend Foundation

Purpose: create safe backend boundaries without changing product behavior.

Tasks:

- Add `backend/config/env.js` to read and validate environment variables.
- Move MongoDB URI to `process.env.MONGODB_URI`.
- Restrict CORS through `CORS_ORIGINS`.
- Add `helmet`.
- Add request ID and basic request logging.
- Add centralized `asyncHandler`, `AppError`, 404 handler, and error handler.
- Normalize response status codes for new/changed endpoints.
- Add validation middleware using a schema library such as Zod or Joi.
- Add backend test framework with Supertest.

Acceptance criteria:

- Existing endpoints still work.
- Backend fails fast when required environment variables are missing.
- No hard-coded database credentials remain in code.
- New error handler returns consistent JSON errors.

Architectural decision:

- Do this before Clerk so auth migration starts from a cleaner server boundary.

## Phase 2: Service Layer Extraction

Purpose: make business logic testable before changing auth and payment.

Tasks:

- Create `catalogService` for listing, adding, and removing food.
- Create `cartService` for get/add/remove cart behavior.
- Create `orderService` for order listing, user order history, status update, and order creation.
- Move order total calculation into `orderService`.
- Keep controllers as thin request/response adapters.
- Add unit tests for service behavior.

Acceptance criteria:

- Controllers no longer contain core business rules.
- Existing frontend/admin flows still work.
- Service tests cover cart updates and order creation.

Architectural decision:

- Extract first, then change. This minimizes business logic regressions during Clerk/COD migration.

## Phase 3: Secure Admin Boundary

Purpose: close the largest active security hole.

Tasks:

- Add Clerk to admin frontend.
- Add Clerk token attachment in admin API client.
- Add backend Clerk JWT verification middleware.
- Add `requireAdmin` middleware.
- Protect food add/remove, order list, and order status routes.
- Store/admin-check role through Clerk metadata or a local mirrored role.
- Add unauthorized/forbidden tests for admin routes.

Acceptance criteria:

- Unauthenticated requests cannot add/remove foods, read all orders, or update order statuses.
- Authenticated non-admin users cannot access admin endpoints.
- Admin UI still supports add/list/orders after sign-in.

Architectural decision:

- Admin protection comes before customer auth migration because the current admin API exposes customer PII and write operations.

## Phase 4: Customer Clerk Migration

Purpose: replace custom JWT login/register with Clerk for customers.

Tasks:

- Add Clerk provider to customer frontend.
- Replace `LoginPopup` with Clerk sign-in/sign-up UI or custom Clerk-backed screens.
- Replace `localStorage` token usage with Clerk session token retrieval.
- Update API client to send `Authorization: Bearer <token>`.
- Add backend customer auth middleware using Clerk verification.
- Map Clerk user ID to local user/profile data.
- Preserve carts where possible by migrating old user cart data by email during first login, if needed.
- Remove bcrypt/password login dependencies after migration is complete.

Acceptance criteria:

- Customers can sign in with Clerk.
- Cart APIs use Clerk identity, not `req.body.userId`.
- Customer order history is scoped to the authenticated Clerk user.
- Legacy JWT login/register routes are disabled or removed after the frontend no longer uses them.

Architectural decision:

- Clerk owns identity; the app owns carts and orders. Do not store passwords after migration.

## Phase 5: COD-Only Checkout

Purpose: remove Stripe and make order creation server-trusted.

Tasks:

- Remove Stripe option from `PlaceOrder`.
- Remove `/verify` frontend route and component.
- Remove `POST /api/order/place` Stripe endpoint.
- Remove `POST /api/order/verify`.
- Remove `stripe` from backend dependencies.
- Remove `@stripe/stripe-js` from frontend dependencies.
- Remove Stripe environment variables and docs as active runtime requirements.
- Update order creation to read cart from backend and calculate totals from food records.
- Add `paymentMethod: "COD"` and `paymentStatus: "COD_PENDING"` to orders.
- Stop accepting client-provided order amount as trusted data.

Acceptance criteria:

- Checkout has only COD.
- Created orders have backend-calculated totals.
- Cart clears only after successful COD order creation.
- No Stripe package or Stripe runtime path remains.

Architectural decision:

- Removing Stripe entirely is cleaner than feature-flagging it because payment code has security implications and is no longer part of the product.

## Phase 6: Data Model Hardening

Purpose: make MongoDB enforce more of the domain contract.

Tasks:

- Add timestamps to schemas.
- Add enum validation for food category and order status.
- Replace `order.items` flexible array with typed subdocuments.
- Replace `order.address` flexible object with typed subdocument.
- Add amount subdocument: `subtotal`, `deliveryFee`, `total`.
- Add indexes for:
  - user/profile by Clerk ID.
  - orders by customer and creation date.
  - admin order list by creation date/status.
  - food by category/availability.
- Consider adding `isAvailable` instead of hard-deleting foods.

Acceptance criteria:

- Invalid order statuses and malformed order items cannot be saved.
- User order history and admin order listing have indexed query paths.
- Existing data migration path is documented.

Architectural decision:

- Preserve historical order item snapshots. Do not dynamically derive old order display from current food records.

## Phase 7: API Contract And Frontend Data Layer

Purpose: reduce duplicated API code and make UI flows easier to change.

Tasks:

- Add `frontend/src/api/client.js`.
- Add `admin/src/api/client.js`.
- Move API base URLs to `VITE_API_BASE_URL`.
- Add typed endpoint modules by domain, even in plain JS.
- Split customer context into smaller providers/hooks:
  - auth integration.
  - catalog data.
  - cart state.
- Add loading, empty, and error states for critical screens.

Acceptance criteria:

- Components no longer construct raw endpoint URLs directly.
- Auth token attachment is centralized.
- API errors are handled consistently.

Architectural decision:

- Keep React Context where it helps, but avoid one context owning unrelated concerns.

## Phase 8: Upload And Media Hardening

Purpose: make food image handling production-safe.

Tasks:

- Require admin auth before upload middleware.
- Add file size limit.
- Validate MIME type and extension.
- Generate safe filenames.
- Consider image processing/resizing.
- Move uploads to object storage or managed media service before production traffic.
- Store image URL/key instead of local filename.

Acceptance criteria:

- Unauthenticated uploads are rejected.
- Invalid or oversized files are rejected.
- Images are durable outside local server disk in production.

Architectural decision:

- Local uploads are acceptable only for local development and demos.

## Phase 9: Testing, CI, And Quality Gates

Purpose: make the project safe to evolve.

Tasks:

- Add backend unit/integration tests.
- Add frontend/admin component tests for critical screens.
- Add Playwright smoke test for customer order and admin status update.
- Add GitHub Actions workflow:
  - install
  - lint
  - build
  - test
  - audit
- Add dependency update policy.

Acceptance criteria:

- CI must pass before merge.
- Critical auth/order/admin flows have tests.
- Dependency audit is visible in CI.

## Phase 10: Performance And Scale Improvements

Purpose: address growth without premature complexity.

Tasks:

- Add pagination to food and order list APIs.
- Add server-side sorting/filtering for admin orders.
- Use `.lean()` and projections for read-only queries.
- Add frontend pagination/infinite loading where needed.
- Add caching headers for public catalog/images.
- Optimize image sizes.

Acceptance criteria:

- Admin order list does not fetch all orders.
- Customer order history is paginated.
- Catalog API supports category filtering efficiently.

## Priority Order

Recommended sequence:

1. Secrets/config cleanup.
2. Backend foundation and error handling.
3. Service extraction.
4. Admin Clerk protection.
5. Customer Clerk migration.
6. Stripe removal and COD-only checkout.
7. Data model hardening.
8. API client cleanup.
9. Upload hardening.
10. Tests/CI expansion and performance improvements.

## Risk Register

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Breaking existing carts during Clerk migration | Customers lose cart state | Map carts by email where possible or accept documented cart reset before launch. |
| Admin role misconfiguration | Unauthorized access or blocked admins | Backend tests for 401/403 and a documented role setup checklist. |
| Order totals change during server-side recalculation | Checkout mismatch | Add tests with fixed food fixtures and keep delivery fee centralized. |
| Existing orders have old schema | Admin/order pages fail | Add backward-compatible reads or a one-time migration. |
| Removing Stripe leaves dead routes/pages | Confusing and insecure code | Search for Stripe references and remove packages, routes, env vars, and UI together. |

## Done Definition

The platform can be considered refactored to the target baseline when:

- Clerk is the only authentication system.
- Admin APIs require admin authorization.
- Stripe is fully removed.
- COD order totals are calculated by the backend.
- Secrets and URLs are environment-driven.
- Core order/cart/admin behavior is covered by tests.
- CI runs lint, build, and tests.
- The backend has validation, rate limiting, secure headers, and centralized error handling.
