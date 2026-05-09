# Backend Audit

This audit covers only the backend application in `backend/`. It is based on source inspection of `server.js`, routes, middleware, controllers, models, config, and dependency usage. No backend code was modified.

## Executive Summary

The backend is a compact Express + Mongoose API for a restaurant ordering app. It uses a conventional structure:

- `server.js` wires middleware, database connection, static image serving, and routers.
- `routes/` defines API endpoints.
- `controllers/` perform request handling and database operations.
- `models/` define Mongoose schemas.
- `middleware/auth.js` verifies customer JWTs.

The implementation is suitable for a prototype, but it is not production-ready. The largest backend risks are exposed credentials, unauthenticated admin operations, weak payment verification, hard-coded environment-specific URLs, missing validation, open CORS, no rate limiting, no centralized error handling, local-disk uploads, unpaginated queries, and no observability.

## 1. API Architecture

### Current Structure

```text
backend
├── config
│   └── db.js
├── controllers
│   ├── cartController.js
│   ├── foodController.js
│   ├── orderController.js
│   └── userController.js
├── middleware
│   └── auth.js
├── models
│   ├── foodModel.js
│   ├── orderModel.js
│   └── userModel.js
├── routes
│   ├── cartRoute.js
│   ├── foodRoute.js
│   ├── orderRoute.js
│   └── userRoute.js
└── server.js
```

### Server Setup

`backend/server.js`:

- Creates an Express app.
- Applies `express.json()`.
- Applies global `cors()`.
- Connects to MongoDB.
- Mounts routers:
  - `/api/user`
  - `/api/food`
  - `/api/cart`
  - `/api/order`
- Serves local uploads from `/images`.
- Exposes a basic root endpoint `/`.
- Starts the app on `process.env.PORT || 4000`.

### Route Map

| Method | Route | Auth | Controller | Purpose |
| --- | --- | --- | --- | --- |
| `POST` | `/api/user/register` | No | `registerUser` | Create customer account and return JWT. |
| `POST` | `/api/user/login` | No | `loginUser` | Authenticate customer and return JWT. |
| `GET` | `/api/food/list` | No | `listFood` | Return all food items. |
| `POST` | `/api/food/add` | No | `addFood` | Upload image and create food item. |
| `POST` | `/api/food/remove` | No | `removeFood` | Delete food item and image. |
| `POST` | `/api/cart/get` | Customer JWT | `getCart` | Return authenticated user's cart. |
| `POST` | `/api/cart/add` | Customer JWT | `addToCart` | Increment item in authenticated user's cart. |
| `POST` | `/api/cart/remove` | Customer JWT | `removeFromCart` | Decrement item in authenticated user's cart. |
| `GET` | `/api/order/list` | No | `listOrders` | Return all orders for admin UI. |
| `POST` | `/api/order/userorders` | Customer JWT | `userOrders` | Return authenticated user's orders. |
| `POST` | `/api/order/place` | Customer JWT | `placeOrder` | Create Stripe Checkout order. |
| `POST` | `/api/order/placecod` | Customer JWT | `placeOrderCod` | Create COD order. |
| `POST` | `/api/order/status` | No | `updateStatus` | Update order status. |
| `POST` | `/api/order/verify` | No | `verifyOrder` | Mark Stripe order paid or delete unpaid order. |
| `GET` | `/images/:file` | No | Express static | Serve uploaded food images. |

### Architectural Strengths

- Clear route/controller/model separation.
- Small API surface that is easy to understand.
- Mongoose schemas define core domain entities.
- Customer-only auth middleware is simple and reusable.

### Architectural Weaknesses

- No service layer; controllers directly contain business rules, database writes, Stripe calls, and response formatting.
- Admin and public APIs are mixed in the same route files without authorization boundaries.
- Payment workflow and order workflow are tightly coupled.
- No API versioning.
- No centralized request validation.
- No centralized error handling.
- No typed or documented API contract.

## 2. Middleware Flow

### Global Middleware

Current global middleware order:

1. `express.json()`
2. `cors()`
3. Router mounts
4. Static image route through `express.static('uploads')`

### Route-Level Middleware

Only one custom middleware exists:

- `authMiddleware` in `backend/middleware/auth.js`.

It is applied to:

- Cart routes.
- Customer order routes.
- Stripe/COD order placement routes.

It is not applied to:

- User login/register.
- Food add/remove.
- Admin order list.
- Admin order status update.
- Payment verification.

### Missing Middleware

- Request validation middleware.
- Central error handler.
- 404 handler for unmatched API routes.
- Request logging middleware.
- Rate limiting middleware.
- Security headers middleware such as Helmet.
- CORS allowlist middleware.
- Compression middleware.
- File upload validation middleware.
- Authentication/authorization middleware for admin routes.
- Request ID/correlation ID middleware.

## 3. Authentication / Authorization Flow

### Customer Registration

1. `POST /api/user/register`.
2. Controller checks existing email.
3. Controller validates email format.
4. Controller checks password length.
5. Controller hashes password with bcrypt.
6. Controller saves user.
7. Controller signs JWT with `{ id: user._id }`.
8. Controller returns token.

### Customer Login

1. `POST /api/user/login`.
2. Controller finds user by email.
3. Controller compares password with bcrypt.
4. Controller signs JWT.
5. Controller returns token.

### Auth Middleware

1. Reads `token` from `req.headers`.
2. If missing, returns `{ success: false, message: 'Not Authorized Login Again' }`.
3. Verifies token with `process.env.JWT_SECRET`.
4. Writes decoded `id` to `req.body.userId`.
5. Calls `next()`.

### Authorization Status

Customer authorization:

- Basic user identity exists through JWT.
- User-specific cart/order reads use injected `userId`.

Admin authorization:

- Not implemented.
- Food creation/deletion and order management are public if the API is reachable.

### Auth/Authorization Issues

- JWT has no expiration.
- JWT secret is weak in `.env`.
- Token uses custom `token` header instead of `Authorization: Bearer`.
- Middleware mutates `req.body`, mixing trusted server data with client-controlled payload.
- No role or permission model.
- No admin user model.
- No token revocation.
- No refresh-token strategy.
- No account lockout.
- No password reset.
- No email verification.
- Auth failures return HTTP 200 instead of 401/403.

## 4. Database Interaction Patterns

### Models

#### User

Fields:

- `name`
- `email`
- `password`
- `cartData`

Notes:

- `email` is unique.
- `cartData` is a flexible object with food ID keys and quantity values.
- `minimize: false` preserves empty cart objects.

#### Food

Fields:

- `name`
- `description`
- `price`
- `image`
- `category`

#### Order

Fields:

- `userId`
- `items`
- `amount`
- `address`
- `status`
- `date`
- `payment`

Notes:

- `userId` is stored as a string instead of `ObjectId`.
- `items` is an untyped array.
- `address` is an untyped object.

### Query Patterns

Food:

- `foodModel.find({})`
- `foodModel.findById(req.body.id)`
- `foodModel.findByIdAndDelete(req.body.id)`

User:

- `userModel.findOne({ email })`
- `userModel.findOne({ _id: req.body.userId })`
- `userModel.findById(req.body.userId)`
- `userModel.findByIdAndUpdate(req.body.userId, { cartData })`

Order:

- `orderModel.find({})`
- `orderModel.find({ userId: req.body.userId })`
- `orderModel.findByIdAndUpdate(orderId, ...)`
- `orderModel.findByIdAndDelete(orderId)`

### Database Pattern Issues

- Controllers directly perform database work.
- No transactions for multi-step flows.
- No `lean()` on read-only queries.
- No pagination or projection on list endpoints.
- No explicit indexes except user email uniqueness.
- No validation for object IDs before Mongoose calls.
- Cart updates are read-modify-write and can lose concurrent updates.
- Order creation trusts client-provided item snapshots and totals.
- Local image file deletion and database deletion are not transactional.

## 5. Query Optimization Issues

### Unpaginated Collection Reads

- `foodModel.find({})` returns every food item.
- `orderModel.find({})` returns every order.
- `orderModel.find({ userId })` returns every order for a user.

Impact:

- Larger datasets will increase response time, memory usage, and frontend render cost.

### Missing Sorts

- Admin order listing returns unsorted data and the frontend reverses it.
- User orders are not explicitly sorted.

Impact:

- Result order depends on database natural order.
- Sorting client-side wastes bandwidth and CPU.

### Missing Indexes

Recommended indexes:

- `users.email` unique index already implied by schema.
- `orders.userId`.
- `orders.date`.
- Compound: `{ userId: 1, date: -1 }`.
- Compound: `{ status: 1, date: -1 }`.
- Optional: `foods.category`.

### Missing Projections

List endpoints return full documents. Examples:

- Food list returns every field.
- Order list returns full address and item snapshots.

Production improvement:

- Return only required fields for each client view.

### No `lean()`

Read-only list endpoints hydrate Mongoose documents even though plain objects are enough.

Production improvement:

- Use `.lean()` on read-heavy endpoints when document methods are not needed.

## 6. Validation Issues

### Current Validation

Only registration has meaningful validation:

- Email format through `validator.isEmail`.
- Password length at least 8.
- Duplicate email check.

### Missing Validation

User:

- Missing required email check before `validator.isEmail`.
- No email normalization/lowercasing.
- Password strength check is minimal.
- Name length/content not validated.

Food:

- No server-side validation for uploaded file presence.
- No image MIME/content validation.
- No file size validation.
- No category allowlist.
- No price min/max validation.
- No description/name length validation.

Cart:

- No validation for `itemId`.
- No check that item exists.
- No max quantity.
- No object ID validation.

Order:

- No validation for delivery address shape.
- No validation for phone/email/zipcode.
- No validation that cart/order items exist.
- No server-side recalculation of item prices or amount.
- No validation that quantity is positive.
- No validation of payment method beyond route selection.

Order status:

- No status enum validation.
- Anyone can submit arbitrary status strings.

Payment verification:

- No validation that `orderId` is valid.
- No verification against Stripe.
- No ownership check.

## 7. Error Handling Quality

### Current Error Handling

Most controllers use local `try/catch` and return:

```json
{ "success": false, "message": "Error" }
```

or similarly generic messages.

### Problems

- No centralized error middleware.
- No structured error classes.
- No HTTP status codes for failures.
- Most failures return HTTP 200.
- Errors are logged with `console.log`.
- Some errors are swallowed:
  - `fs.unlink(..., () => {})`.
- Some errors may leak implementation details:
  - Auth middleware returns raw JWT error message.
- No distinction between:
  - validation errors
  - authentication errors
  - authorization errors
  - not found
  - conflict
  - payment provider failure
  - database failure

### Production-Grade Improvements

- Add global error handler.
- Add async error wrapper.
- Return meaningful HTTP statuses:
  - 400 validation error
  - 401 unauthenticated
  - 403 unauthorized
  - 404 not found
  - 409 conflict
  - 422 semantic validation failure
  - 500 internal error
- Use consistent error response shape.
- Log full internal error details server-side only.

## 8. Security Vulnerabilities

### Critical

- MongoDB credentials are hard-coded in `backend/config/db.js`.
- Stripe secret exists in local `.env`.
- Admin routes are public:
  - Add food.
  - Remove food.
  - List all orders.
  - Update order status.
- Stripe payment verification trusts frontend-provided `success` and `orderId`.
- Order amounts and item prices are trusted from the client.

### High

- JWT has no expiration.
- Weak JWT secret.
- Global open CORS.
- File upload endpoint has no authentication.
- File upload endpoint has no size/type/content restrictions.
- `GET /api/order/list` exposes customer PII without auth.
- `POST /api/order/status` can update any order without auth.
- `POST /api/food/remove` can delete any food item without auth.
- No rate limiting for login/register.
- No server-side sanitization layer.

### Medium

- Tokens are accepted through a custom header.
- Auth middleware mutates `req.body`.
- No security headers.
- No CSRF strategy if auth later moves to cookies.
- No audit trail for admin actions.
- No dependency update policy.
- No webhook signature verification.

## 9. Rate Limiting Status

Rate limiting is not implemented.

Affected areas:

- `POST /api/user/login`
- `POST /api/user/register`
- `POST /api/food/add`
- `POST /api/food/remove`
- `POST /api/order/place`
- `POST /api/order/placecod`
- `POST /api/order/status`
- File upload route

Risks:

- Brute-force login attempts.
- Registration spam.
- Cart/order write abuse.
- File upload denial of service.
- Expensive Stripe session creation spam.

Production improvements:

- Add IP-based rate limiting.
- Add stricter auth-based limits for authenticated users.
- Add upload-specific file size and request limits.
- Add bot protection or CAPTCHA for auth flows if needed.

## 10. Logging / Monitoring Status

### Current Logging

- `console.log("DB Connected")`.
- `console.log(error)` in controllers.
- `console.log(req.body)` in order status update.
- Server startup log.

### Missing Observability

- Structured logging.
- Request logs.
- Error aggregation.
- Metrics.
- Tracing.
- Request IDs.
- Performance timing.
- Security/audit logs.
- Payment event logs.
- Admin action logs.
- Alerting.

### Production Improvements

- Add structured logger such as Pino or Winston.
- Add request logging with request ID.
- Add centralized error tracking.
- Add metrics for:
  - request count
  - latency
  - error rate
  - database query latency
  - Stripe failures
  - upload failures
- Add audit logs for admin operations.

## 11. Scalability Bottlenecks

### Local Upload Storage

Uploads are stored in `backend/uploads` and served by Express.

Bottlenecks:

- Does not scale across multiple instances.
- Not reliable on serverless platforms.
- No CDN.
- No image optimization.
- No backup or lifecycle management.

### Unpaginated Reads

Order and food list APIs return complete collections.

Bottlenecks:

- Large memory use.
- Slow responses.
- Heavy frontend rendering.

### Cart Storage in User Document

Cart is stored as a flexible object inside the user document.

Bottlenecks:

- Full object read/write per cart update.
- Race condition under concurrent updates.
- Hard to query or analyze cart contents.

### Synchronous Multi-Step Order Flow

Stripe order flow:

1. Save order.
2. Clear cart.
3. Create Stripe session.

Bottlenecks:

- No transaction.
- Cart clears before payment confirmation.
- Failure at Stripe session creation leaves inconsistent state.

### No Background Job Layer

Missing:

- Email notifications.
- Payment reconciliation.
- Order status event processing.
- Cleanup jobs for stale unpaid orders.

## 12. File Upload / Security Handling

### Current Flow

1. `multer.diskStorage` saves uploads into `uploads`.
2. Filename is `${Date.now()}${file.originalname}`.
3. Food controller stores filename in MongoDB.
4. Express serves files through `/images`.
5. Remove food calls `fs.unlink` and deletes database record.

### Issues

- Upload route is unauthenticated.
- No file size limit.
- No MIME allowlist.
- No magic-byte/content validation.
- Original filename is included in stored filename.
- No filename sanitization beyond timestamp prefix.
- No virus/malware scanning.
- No image re-encoding.
- No protection against storage exhaustion.
- `uploads` directory availability is assumed.
- `fs.unlink` errors are ignored.
- Image delete and database delete are not atomic.

### Production Improvements

- Authenticate admin uploads.
- Enforce file size limit.
- Validate MIME and file signature.
- Generate random server-side filenames.
- Store files in object storage.
- Serve through CDN.
- Re-encode images.
- Add upload logging and quotas.

## 13. Session / Token Handling

### Current Token Model

- Stateless JWT.
- Payload contains only user ID.
- Token signed with `JWT_SECRET`.
- No expiration.
- Client stores token in local storage.
- Token is sent through custom `token` header.

### Issues

- No expiration means long-lived compromise.
- No refresh token lifecycle.
- No revocation list.
- No device/session tracking.
- No role claims.
- No issuer/audience claims.
- No rotation strategy.
- Raw JWT errors are returned to client.
- Auth middleware writes user ID into `req.body`.

### Production Improvements

- Set `expiresIn`.
- Use standard `Authorization: Bearer` header.
- Add roles/permissions or fetch user roles server-side.
- Use HTTP-only secure cookies if appropriate.
- Implement refresh-token rotation if sessions need longevity.
- Add logout invalidation strategy.
- Add token issuer/audience validation.
- Attach auth context to `req.user`, not `req.body`.

## 14. Production Readiness Score

Overall backend production readiness score: **2.5 / 10**

### Scoring Breakdown

| Area | Score | Notes |
| --- | ---: | --- |
| API structure | 5/10 | Clear simple structure, but no versioning/service layer/contracts. |
| Authentication | 3/10 | Basic JWT works for customers, but no expiration or robust session model. |
| Authorization | 1/10 | Admin actions are unauthenticated. |
| Validation | 2/10 | Minimal registration validation only. |
| Error handling | 2/10 | Local generic catches, no status codes or central handler. |
| Security | 1/10 | Exposed secrets, public admin APIs, weak payment verification. |
| Database design | 4/10 | Basic models exist, but weak nested schemas and indexes. |
| Scalability | 2/10 | Local uploads, unpaginated reads, no queue/cache/CDN. |
| Observability | 1/10 | Console logs only. |
| Deployment config | 2/10 | Uses `PORT`, but URLs/secrets/DB are mostly hard-coded. |

This score reflects production suitability, not prototype functionality. As a learning/demo app, the backend is coherent; as a public production API, it needs substantial hardening.

## 15. Missing Enterprise-Level Backend Practices

### API and Architecture

- API versioning.
- OpenAPI/Swagger contract.
- Request/response DTOs.
- Service layer.
- Repository/data-access layer.
- Domain-level validation.
- Dependency injection or explicit module boundaries.
- Consistent response envelope.

### Security

- Secrets management.
- Admin RBAC.
- Fine-grained authorization policies.
- Security headers.
- CORS allowlist.
- Rate limiting.
- Input sanitization.
- File scanning.
- Payment webhook signature verification.
- Audit logging.
- Dependency scanning policy.

### Reliability

- Centralized error handling.
- Health/readiness/liveness endpoints.
- Graceful shutdown.
- Database connection retry/backoff.
- Transaction management for multi-write flows.
- Idempotency keys for order/payment endpoints.
- Background job processing.
- Stale payment/order cleanup.

### Data and Scale

- Pagination.
- Sorting and filtering.
- Index strategy.
- Query projections.
- Object storage/CDN for images.
- Data migration tooling.
- Backup and restore process.
- Archival strategy.

### Observability

- Structured logs.
- Request IDs.
- Metrics.
- Tracing.
- Error monitoring.
- Alerting.
- Payment event dashboards.
- Admin action audit trail.

### Testing and Delivery

- Unit tests.
- Integration tests.
- Contract tests.
- Payment webhook tests.
- Upload security tests.
- CI/CD pipeline.
- Environment-specific configuration.
- Deployment manifests.
- Smoke tests.

## Backend Improvement Priority

1. Rotate exposed secrets and move MongoDB/Stripe/JWT config to environment variables.
2. Add admin authentication and authorization before exposing the API publicly.
3. Replace Stripe redirect-based verification with Stripe webhooks.
4. Calculate order totals server-side from database food prices.
5. Add request validation schemas for every route.
6. Add centralized error handling and proper HTTP status codes.
7. Add CORS allowlist, rate limiting, security headers, and upload limits.
8. Add pagination, sorting, projections, and indexes.
9. Move uploads to object storage/CDN.
10. Add structured logging, monitoring, and audit trails.

