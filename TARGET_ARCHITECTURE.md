# Target Architecture

This document defines the desired architecture for a production-grade, scalable restaurant ordering platform. The goal is not to overengineer the app; the goal is to make the current system secure, maintainable, testable, and credible for real production use.

## Architecture Principles

- Preserve existing business behavior while changing implementation details incrementally.
- Use Clerk as the source of identity and session verification.
- Remove Stripe completely and support cash-on-delivery only.
- Move business rules out of controllers and React components.
- Recalculate order totals on the backend from trusted catalog data.
- Protect every admin operation with authentication and authorization.
- Keep APIs explicit, validated, paginated, and observable.
- Prefer simple modular Express over a framework rewrite.
- Avoid adding infrastructure that is not justified by current product scale.

## Target Application Topology

```text
Customer React App
  └── calls Backend API with Clerk session token

Admin React App
  └── calls Backend API with Clerk session token and admin role

Express API
  ├── auth middleware verifies Clerk JWTs
  ├── route modules define HTTP contracts
  ├── validation middleware validates input
  ├── controllers adapt HTTP to service calls
  ├── services enforce business rules
  ├── repositories/models access MongoDB
  └── centralized error/logging/response handling

MongoDB
  ├── users/customer profiles mapped to Clerk IDs
  ├── foods/catalog
  ├── carts or user-embedded cart state
  └── orders with typed item/address/payment snapshots
```

## Target Repository Structure

Keep the three-app structure initially. A workspace conversion can happen later if dependency duplication becomes painful.

```text
backend
├── config
│   ├── env.js
│   └── db.js
├── controllers
├── middleware
│   ├── requireAuth.js
│   ├── requireAdmin.js
│   ├── validate.js
│   ├── errorHandler.js
│   └── rateLimiters.js
├── models
├── routes
│   └── v1
├── services
│   ├── cartService.js
│   ├── catalogService.js
│   ├── orderService.js
│   └── userService.js
├── utils
│   ├── AppError.js
│   └── asyncHandler.js
├── tests
└── server.js

frontend
├── src
│   ├── api
│   ├── auth
│   ├── components
│   ├── context
│   ├── pages
│   └── utils

admin
├── src
│   ├── api
│   ├── auth
│   ├── components
│   ├── pages
│   └── utils
```

## Backend Target Layers

## Routes

Routes should only define:

- HTTP method and path.
- Authentication/authorization middleware.
- Request validation middleware.
- Controller handler.

Target API prefix:

```text
/api/v1
```

Keep old routes temporarily during migration if needed, but new work should target versioned routes.

## Controllers

Controllers should:

- Read validated request data.
- Read authenticated identity from `req.auth`, not `req.body`.
- Call service methods.
- Return normalized responses.

Controllers should not:

- Calculate business totals.
- Know payment rules.
- Perform multi-step persistence logic.
- Contain provider-specific auth logic.

## Services

Services should own business rules:

- Cart quantity behavior.
- Server-side order total calculation.
- COD order creation.
- Order status transition rules.
- Admin catalog management.
- User profile synchronization with Clerk.

This is the most important maintainability improvement because it makes behavior testable without HTTP or React.

## Models And Data Access

Mongoose can remain the data layer. Add stronger schemas and indexes before considering a database rewrite.

Target model direction:

- Use timestamps on all collections.
- Replace broad `Array`/`Object` fields with typed subdocuments where practical.
- Add indexes for common reads.
- Use `.lean()` for read-only list endpoints.
- Use pagination for all growing lists.

## Authentication And Authorization

Clerk becomes the source of identity.

Target backend auth:

- Verify Clerk session JWTs on protected API routes.
- Store authenticated identity on `req.auth`, for example:

```js
req.auth = {
  clerkUserId,
  role,
  email
}
```

- Never mutate `req.body` with trusted identity.
- Use `Authorization: Bearer <token>` instead of the custom `token` header.

Target roles:

- `customer`: can manage own cart and orders.
- `admin`: can manage catalog and all orders.

Role source:

- Prefer Clerk public/private metadata for admin role.
- Backend must enforce role checks. Frontend route hiding is not sufficient.

Target frontend auth:

- Customer app uses Clerk React components/hooks.
- Admin app uses Clerk and guards admin routes.
- Remove custom login/register modal and password storage.
- Remove JWT persistence in localStorage.

## Target API Surface

Customer APIs:

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/catalog/items` | Optional/none | Paginated food list. |
| `GET` | `/api/v1/cart` | Customer | Read cart. |
| `POST` | `/api/v1/cart/items` | Customer | Add/increment item. |
| `PATCH` | `/api/v1/cart/items/:foodId` | Customer | Set quantity. |
| `DELETE` | `/api/v1/cart/items/:foodId` | Customer | Remove item. |
| `POST` | `/api/v1/orders` | Customer | Create COD order from current cart and address. |
| `GET` | `/api/v1/orders/me` | Customer | Paginated own order history. |

Admin APIs:

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/admin/catalog/items` | Admin | Create food item. |
| `PATCH` | `/api/v1/admin/catalog/items/:id` | Admin | Update food item. |
| `DELETE` | `/api/v1/admin/catalog/items/:id` | Admin | Remove or deactivate food item. |
| `GET` | `/api/v1/admin/orders` | Admin | Paginated order list. |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Admin | Update fulfillment status. |

## Target Data Model

## User Profile

Keep a local user profile for app-specific data while Clerk owns authentication.

Fields:

- `clerkUserId`: unique string.
- `email`: string.
- `name`: string.
- `role`: `customer` or `admin`, if role is mirrored locally.
- `createdAt`, `updatedAt`.

Decision:

- Do not store passwords.
- Do not store Clerk secrets in user documents.

## Food

Fields:

- `name`: string.
- `description`: string.
- `price`: number with minimum `0`.
- `imageUrl` or `imageKey`: string.
- `category`: enum/allowlist.
- `isAvailable`: boolean.
- `createdAt`, `updatedAt`.

Indexes:

- `{ category: 1, isAvailable: 1 }`
- optional text index for future search.

## Cart

Recommended near-term approach:

- Keep cart on the user document or profile document if the current scale remains small.
- Make updates atomic and validate food IDs.

Better scalable direction:

- Separate `Cart` collection keyed by `clerkUserId`.
- Items are typed subdocuments:
  - `foodId`
  - `quantity`
  - `addedAt`

Decision:

- Do not migrate cart storage before Clerk unless needed. Cart migration should happen after identity is stable.

## Order

Fields:

- `customerId` or `clerkUserId`: required string.
- `items`: typed order item snapshots.
- `amounts`: subtotal, deliveryFee, total.
- `address`: typed delivery address snapshot.
- `fulfillmentStatus`: enum.
- `paymentMethod`: `"COD"`.
- `paymentStatus`: `"COD_PENDING" | "COD_COLLECTED" | "CANCELLED"`.
- `createdAt`, `updatedAt`.

Order item snapshot:

- `foodId`
- `name`
- `unitPrice`
- `quantity`
- `lineTotal`

Decision:

- Orders should snapshot item names/prices at order time so old orders remain historically accurate after menu changes.
- The snapshot must be built by the backend from trusted food records, not copied from the client.

## COD-Only Payment Model

Stripe should be removed from:

- Backend dependencies.
- Frontend dependencies.
- Order controller/service logic.
- `/verify` route/page.
- Environment variables.
- Documentation describing active runtime behavior.

COD target behavior:

1. Customer submits delivery address.
2. Backend reads authenticated user's cart.
3. Backend fetches food records by ID.
4. Backend validates availability and quantities.
5. Backend calculates subtotal, delivery fee, and total.
6. Backend creates order with `paymentMethod: "COD"` and `paymentStatus: "COD_PENDING"`.
7. Backend clears cart after successful order creation.
8. Admin can mark fulfillment status and optionally payment collection status.

## Security Target

Required controls:

- No secrets in source.
- Validated environment variables at boot.
- Restricted CORS allowlist per environment.
- Helmet security headers on API.
- Rate limiting on auth-adjacent and write endpoints.
- Clerk session verification for customer routes.
- Admin authorization for admin routes.
- Input validation on every mutating endpoint.
- Server-side price calculation.
- File upload validation and admin-only access.
- Consistent HTTP status codes.
- Centralized error handling.
- Sanitized logs with request IDs.

## Frontend Target

Customer frontend:

- Use Clerk for sign-in, sign-up, user button, session token retrieval, and route guards.
- Replace global `StoreContext` responsibilities with smaller modules:
  - API client.
  - Cart state.
  - Catalog state.
  - Auth integration.
- Move API URLs to Vite environment variables.
- Remove Stripe option and `/verify` route.
- Checkout should only show COD.

Admin frontend:

- Use Clerk for auth and admin route protection.
- Add an API client that attaches Clerk token.
- Hide admin UI until role is verified.
- Keep server-side authorization as the real control.
- Paginate orders and food list as backend support lands.

## Configuration Target

Add environment examples:

- `backend/.env.example`
- `frontend/.env.example`
- `admin/.env.example`

Backend config should validate:

- `NODE_ENV`
- `PORT`
- `MONGODB_URI`
- `CLERK_SECRET_KEY` or Clerk JWKS config
- `CLERK_PUBLISHABLE_KEY` if needed
- `CORS_ORIGINS`

Frontend/admin config should use:

- `VITE_API_BASE_URL`
- `VITE_CLERK_PUBLISHABLE_KEY`

## Testing Target

Minimum test pyramid:

- Backend unit tests for services.
- Backend integration tests for routes using Supertest and an isolated test database.
- Frontend component tests for critical checkout/cart behavior.
- Admin component tests for order status updates.
- E2E smoke test for browse, cart, Clerk-authenticated checkout, and admin order update.

First tests to add:

1. Order total is calculated server-side.
2. Admin endpoints reject unauthenticated requests.
3. Customer cannot read another customer's orders.
4. COD order creates order and clears cart.
5. Invalid food IDs and quantities are rejected.

## Deployment And Operations Target

Required production basics:

- CI runs install, lint, build, tests, and dependency audit.
- Health endpoint for API.
- Structured logging.
- Centralized error monitoring.
- Separate dev/staging/prod environment values.
- Secret rotation documented.
- MongoDB Atlas IP/network controls and least-privilege user.
- Static/uploaded images moved to object storage or managed media service before real production traffic.

## Architectural Decisions

## Keep Express

Express is sufficient for the current scale. A framework rewrite would add migration risk without solving the immediate security and correctness issues.

## Keep MongoDB

MongoDB is acceptable for catalog, carts, and orders if schemas and indexes are strengthened. The current problem is weak modeling, not the database choice.

## Add Services Before Large Feature Work

Services create a testable place for business logic. This is the highest-leverage refactor before Clerk and COD migration because it reduces the chance of breaking existing flows.

## Use Clerk For Identity Only

Clerk should own authentication, sessions, and user identity. The app should still own restaurant-specific data such as carts, orders, roles, and delivery addresses.

## Remove Stripe Instead Of Leaving Disabled Code

Since the product direction is COD-only, Stripe should be removed completely. Dead payment code is a security and maintenance liability.

## Avoid Premature Microservices

The target remains a modular monolith. Separate services, queues, and workers can be introduced later when product scale requires them.
