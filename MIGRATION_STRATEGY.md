# Migration Strategy

This strategy explains how to move from the current JWT + Stripe prototype to a Clerk + COD production baseline without breaking existing business logic.

## Migration Objectives

- Replace custom JWT authentication with Clerk.
- Remove Stripe completely.
- Make COD the only checkout path.
- Preserve customer-facing behavior where possible.
- Protect admin operations before exposing production data.
- Avoid a high-risk big-bang rewrite.

## Current To Target Mapping

| Area | Current | Target |
| --- | --- | --- |
| Customer auth | Custom email/password and JWT | Clerk sessions |
| Admin auth | None | Clerk auth plus admin role |
| Token transport | Custom `token` header | `Authorization: Bearer <Clerk session token>` |
| User identity | Mongo user `_id` | Clerk user ID, optionally mirrored locally |
| Password storage | Bcrypt hashes in MongoDB | No app-managed passwords |
| Payment | Stripe and COD | COD only |
| Payment state | Boolean `payment` | Explicit COD payment status |
| Order pricing | Client-supplied amount/items | Backend-calculated from food records |
| Admin APIs | Public | Admin-only |
| Config | Hard-coded URLs/secrets | Environment-driven config |

## Recommended Migration Shape

Use a staged compatibility migration:

1. Add new secure paths beside existing paths.
2. Move frontend/admin consumers to the new paths.
3. Confirm behavior with tests.
4. Remove old paths and packages.

This keeps each change reviewable and allows rollback to a known working state.

## Stage 1: Prepare Configuration And Secrets

Tasks:

- Rotate exposed MongoDB credentials before real deployment.
- Move MongoDB URI to `MONGODB_URI`.
- Add environment examples for all apps.
- Move frontend/admin API URLs to Vite env vars.
- Define allowed CORS origins per environment.
- Ensure `.env` files are ignored.

Validation:

- Backend starts only when required env vars are present.
- Frontend/admin build with environment-provided API URLs.
- No database URI is hard-coded in source.

Rollback:

- Revert config module only if app cannot boot locally, but do not reintroduce real secrets into source.

## Stage 2: Introduce Clerk Without Removing JWT

Purpose:

- Add Clerk verification capability while current JWT flows still work.

Backend tasks:

- Install Clerk backend dependency.
- Add `requireClerkAuth` middleware.
- Attach identity to `req.auth`.
- Add `requireAdmin` middleware.
- Add a user/profile sync helper:
  - Input: Clerk user ID, email, name.
  - Output: local profile record if the app needs one.

Frontend/admin tasks:

- Add Clerk publishable key env vars.
- Add Clerk provider wrappers.
- Add helper for retrieving session token.

Validation:

- A test route or protected new endpoint can verify Clerk tokens.
- Existing JWT customer flow still works during this stage.

Rollback:

- Disable new Clerk-protected routes without affecting legacy JWT routes.

## Stage 3: Lock Down Admin First

Purpose:

- Close the highest-risk production issue before customer migration.

Tasks:

- Require Clerk auth and admin role for:
  - Add food.
  - Remove food.
  - List all orders.
  - Update order status.
- Update admin API client to send Clerk token.
- Add admin route guards in React.
- Configure admin role in Clerk metadata.

Validation:

- Anonymous calls to admin endpoints return 401.
- Authenticated non-admin calls return 403.
- Admin user can still add/list foods and update orders.

Rollback:

- Temporarily keep admin UI deployed only in a private environment.
- Do not reopen public admin APIs in production.

## Stage 4: Migrate Customer Identity

Purpose:

- Move customer cart/order APIs from Mongo user JWT identity to Clerk identity.

Identity options:

| Option | Description | Recommendation |
| --- | --- | --- |
| Hard cutover | New Clerk users start with empty carts | Simple and acceptable before real production launch. |
| Email-based cart migration | On first Clerk login, find old Mongo user by email and transfer cart/orders | Better if real users already exist. |
| Dual-auth window | Accept JWT and Clerk on selected endpoints temporarily | Useful for phased rollout, but remove quickly. |

Recommended approach:

- If this is still portfolio/demo data, use hard cutover.
- If real customer data matters, use email-based migration with an idempotent `migratedToClerkUserId` marker.

Backend tasks:

- Update cart APIs to use `req.auth.clerkUserId`.
- Update user order history to use Clerk identity.
- Add profile creation/sync on first authenticated request.
- Stop writing trusted user ID into `req.body`.

Frontend tasks:

- Replace `LoginPopup` with Clerk sign-in/sign-up.
- Replace token state/localStorage with Clerk session token retrieval.
- Update cart loading after Clerk auth state is ready.
- Update route guards for checkout and my orders.

Validation:

- Signed-out customer can browse menu.
- Signed-in customer can manage cart.
- Signed-in customer can view only their orders.
- Missing token returns 401.
- Customer cannot spoof another user ID in request body.

Rollback:

- Keep legacy JWT endpoints until frontend migration is verified.
- Once verified, remove legacy login/register and JWT middleware.

## Stage 5: Remove Stripe And Convert To COD-Only

Purpose:

- Eliminate unused payment provider code and insecure payment verification.

Removal checklist:

- Remove Stripe payment option from checkout UI.
- Remove `/verify` route and component.
- Remove backend Stripe import and client initialization.
- Remove `placeOrder` Stripe controller path.
- Remove `verifyOrder`.
- Remove `/api/order/place` and `/api/order/verify` or return 410 during transition.
- Remove `stripe` package from backend.
- Remove `@stripe/stripe-js` package from frontend.
- Remove Stripe env vars from docs and deployment configuration.

COD creation target:

1. Customer submits address only.
2. Backend reads authenticated cart.
3. Backend loads food records by ID.
4. Backend validates items are available.
5. Backend calculates subtotal and delivery fee.
6. Backend creates order with:
   - `paymentMethod: "COD"`
   - `paymentStatus: "COD_PENDING"`
   - fulfillment status default.
7. Backend clears cart.

Validation:

- Client cannot lower price or total by modifying payload.
- Order creation works without Stripe env vars.
- Search for `stripe`, `session_url`, `/verify`, and `payment === "stripe"` returns no active runtime references.

Rollback:

- Before package removal, a short-lived feature branch can restore Stripe. After removal, rollback requires reverting the COD-only PR.

## Stage 6: Data Migration

Purpose:

- Bring existing MongoDB documents into the stronger target shape.

User migration:

- Add `clerkUserId` to local user/profile records where needed.
- Stop requiring `password` for Clerk-backed profiles, or create a new profile model.
- Normalize email casing.

Order migration:

- Preserve existing order history.
- Add default values for new fields:
  - `paymentMethod: "COD"` for COD orders.
  - `paymentStatus: "COD_PENDING"` or inferred status.
  - `amounts.total` from old `amount`.
  - `amounts.deliveryFee` from configured delivery fee if inferable.
  - `amounts.subtotal = amount - deliveryFee` if safe.
- Keep compatibility reads for old `amount` during transition.

Food migration:

- Add `isAvailable: true` to existing food records.
- Add normalized category values if enforcing enum.
- Convert image filename to image URL/key when media storage changes.

Migration safety rules:

- Backup database before migration.
- Write idempotent scripts.
- Dry run against staging data.
- Log counts of changed/skipped records.
- Do not delete legacy fields until app reads no longer need them.

## Stage 7: Contract Migration

Purpose:

- Move clients from legacy endpoints to versioned APIs.

Approach:

- Introduce `/api/v1` routes.
- Keep old routes temporarily if the frontend/admin still use them.
- Update API clients in frontend/admin.
- Add tests for old and new behavior during transition.
- Remove old routes after consumers are moved.

Compatibility examples:

- Old: `POST /api/cart/add`
- New: `POST /api/v1/cart/items`

- Old: `POST /api/order/placecod`
- New: `POST /api/v1/orders`

- Old: `GET /api/order/list`
- New: `GET /api/v1/admin/orders`

## Stage 8: Deployment Migration

Environment rollout:

1. Local development with Clerk dev instance.
2. Staging with staging MongoDB and Clerk app.
3. Production with production MongoDB and Clerk app.

Required environment variables:

Backend:

- `NODE_ENV`
- `PORT`
- `MONGODB_URI`
- `CORS_ORIGINS`
- Clerk verification settings.

Frontend/admin:

- `VITE_API_BASE_URL`
- `VITE_CLERK_PUBLISHABLE_KEY`

Production checklist:

- MongoDB Atlas password rotated.
- Atlas network access restricted.
- Clerk production keys configured.
- Admin users assigned role metadata.
- CORS allows only deployed frontend/admin origins.
- Stripe env vars removed.
- CI is green.

## Testing Strategy During Migration

Backend tests:

- Auth middleware accepts valid Clerk token.
- Auth middleware rejects missing/invalid token.
- Admin middleware rejects non-admin.
- COD order calculates totals server-side.
- Cart clears after successful order.
- User order list is scoped to authenticated identity.

Frontend tests:

- Signed-out checkout redirects to sign-in.
- Signed-in checkout submits COD order.
- Stripe option is absent.
- My orders renders authenticated data.

Admin tests:

- Admin pages require auth.
- Order status update sends authorized request.
- Food create/remove uses authorized API client.

E2E smoke:

- Customer browses menu, signs in, adds item, places COD order.
- Admin signs in, sees order, updates status.
- Customer sees updated status.

## Cutover Criteria

Do not remove legacy JWT/Stripe code until:

- Customer frontend no longer calls JWT login/register.
- Admin frontend sends Clerk tokens.
- Backend tests prove admin endpoints reject unauthenticated requests.
- COD order endpoint is server-calculated and tested.
- Stripe references are unused.
- Staging smoke test passes end to end.

## Rollback Strategy

Rollback by phase:

- Config changes: restore previous env values, not source secrets.
- Admin Clerk: disable public admin deployment if authorization breaks.
- Customer Clerk: keep legacy JWT routes until Clerk checkout is verified.
- COD-only: rollback the Stripe-removal PR only if product direction changes or COD order creation fails in staging.
- Data migration: restore database backup if migration corrupts data; use idempotent scripts to avoid partial duplicate work.

## Communication Notes For Portfolio/Interview Use

This migration demonstrates senior engineering judgment because it:

- Prioritizes security risks before polish.
- Uses a modular monolith instead of premature microservices.
- Replaces auth with a managed identity provider while keeping app-owned domain data.
- Removes dead payment code instead of keeping insecure legacy paths.
- Moves order pricing to the server to protect revenue integrity.
- Adds tests around the riskiest business rules before deeper refactors.

## Final Target State

The migration is complete when:

- Clerk is the only active auth mechanism.
- No passwords or custom JWTs are issued by the app.
- Admin APIs require Clerk admin authorization.
- Stripe is not installed or referenced by runtime code.
- Checkout is COD-only.
- Order totals are calculated by backend services.
- Old auth/payment endpoints are removed or permanently disabled.
- Environment configuration is externalized.
- Tests and CI cover critical auth, cart, order, and admin flows.
