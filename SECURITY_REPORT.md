# Security Report

Generated from source inspection and `npm audit --omit=dev --json` for `backend`, `frontend`, and `admin`. No fixes were applied.

## Executive Summary

The application currently has production-blocking security issues. The most serious are exposed secrets, unauthenticated admin endpoints, payment verification based on client-controlled parameters, globally open CORS, and vulnerable dependencies.

## Critical Findings

### SEC-001: MongoDB credentials are hard-coded in source

- Severity: Critical
- File:
  - `backend/config/db.js:5`
- Evidence:
  - MongoDB Atlas URI includes username and password directly in source.
- Impact:
  - Anyone with repository access can connect to the database unless network/IP restrictions prevent it.
  - Secret rotation is required if this repository has been shared or committed.
- Suggested direction:
  - Move URI to `process.env.MONGODB_URI`.
  - Rotate the database password.
  - Restrict Atlas network access and user privileges.

### SEC-002: Stripe secret key exists in `.env`

- Severity: Critical
- File:
  - `backend/.env`
- Evidence:
  - `STRIPE_SECRET_KEY` is present in the project working tree.
- Impact:
  - If committed, copied, or deployed incorrectly, the key can be abused.
- Suggested direction:
  - Rotate the Stripe key if exposed.
  - Ensure `.env` is ignored and secrets are managed by the deployment platform.

### SEC-003: Admin APIs are unauthenticated

- Severity: Critical
- Files:
  - `backend/routes/foodRoute.js`
  - `backend/routes/orderRoute.js`
- Exposed operations:
  - `POST /api/food/add`
  - `POST /api/food/remove`
  - `GET /api/order/list`
  - `POST /api/order/status`
- Impact:
  - Anyone who can reach the backend can add/remove menu items, view all orders, and change order statuses.
  - Customer addresses and phone numbers are exposed through `GET /api/order/list`.
- Suggested direction:
  - Add admin authentication and authorization middleware.
  - Separate admin role from customer auth.

### SEC-004: Stripe payment verification trusts client-controlled query params

- Severity: Critical
- Files:
  - `frontend/src/pages/Verify/Verify.jsx:8-17`
  - `backend/controllers/orderController.js:116-129`
- Evidence:
  - Frontend reads `success` and `orderId` from URL and posts them to backend.
  - Backend marks order paid when `success === "true"`.
- Impact:
  - A user can potentially mark an order as paid without a verified Stripe event.
- Suggested direction:
  - Use Stripe webhooks with signature verification.
  - Store Stripe session/payment intent IDs and reconcile payment state server-side.

## High Findings

### SEC-005: JWTs have no expiration

- Severity: High
- File:
  - `backend/controllers/userController.js:7-8`
- Evidence:
  - `jwt.sign({ id }, process.env.JWT_SECRET)` has no `expiresIn`.
- Impact:
  - Tokens remain valid indefinitely unless the secret is rotated.
- Suggested direction:
  - Set short token expiration and implement refresh or re-login flow.

### SEC-006: Weak JWT secret in environment file

- Severity: High
- File:
  - `backend/.env`
- Evidence:
  - `JWT_SECRET="random#secret"`.
- Impact:
  - Weak or shared secrets increase risk of token forgery.
- Suggested direction:
  - Use a long random secret from a secret manager.

### SEC-007: CORS is globally open

- Severity: High
- File:
  - `backend/server.js:17`
- Evidence:
  - `app.use(cors())` allows all origins by default.
- Impact:
  - Any website can make browser requests to the API.
  - Combined with unauthenticated admin endpoints, this is especially dangerous.
- Suggested direction:
  - Restrict origins per environment.

### SEC-008: Order pricing is trusted from the client

- Severity: High
- Files:
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:44-48`
  - `backend/controllers/orderController.js:15-19`
  - `backend/controllers/orderController.js:24-32`
  - `backend/controllers/orderController.js:65-70`
- Evidence:
  - Client sends `items`, `price`, `quantity`, and `amount`.
  - Backend saves and charges based on client data.
- Impact:
  - Users can alter prices, quantities, item names, or totals before submitting.
- Suggested direction:
  - Backend should load products by ID from the database and calculate totals server-side.

### SEC-009: Customer tokens stored in localStorage

- Severity: High
- Files:
  - `frontend/src/components/LoginPopup/LoginPopup.jsx:39`
  - `frontend/src/Context/StoreContext.jsx:64-66`
- Impact:
  - XSS can expose long-lived JWTs.
- Suggested direction:
  - Prefer secure, HTTP-only cookies or harden XSS controls and shorten token lifetime.

### SEC-010: File upload lacks server-side controls

- Severity: High
- Files:
  - `backend/routes/foodRoute.js:8-15`
  - `backend/controllers/foodController.js:17-31`
- Missing controls:
  - File size limit.
  - MIME/content verification.
  - Extension allowlist.
  - Image processing/sanitization.
  - Authenticated admin access.
- Impact:
  - Attackers can upload large or unexpected files if they reach the endpoint.

### SEC-011: Sensitive order data is exposed without auth

- Severity: High
- Files:
  - `backend/routes/orderRoute.js:7`
  - `backend/controllers/orderController.js:83-91`
- Evidence:
  - `GET /api/order/list` returns every order and address without auth.
- Impact:
  - Customer personal information can be read by anyone with API access.

## Medium Findings

### SEC-012: No request body validation

- Severity: Medium
- Affected areas:
  - User registration/login.
  - Food add/remove.
  - Cart add/remove.
  - Order placement.
  - Order status update.
- Impact:
  - Bad input can cause runtime errors, invalid data, or security bypasses.

### SEC-013: No rate limiting

- Severity: Medium
- Affected endpoints:
  - `/api/user/login`
  - `/api/user/register`
  - Admin write endpoints.
- Impact:
  - Login brute force, spam registrations, and write endpoint abuse are easier.

### SEC-014: No password reset, email verification, or account lockout

- Severity: Medium
- Impact:
  - Account recovery and trust controls are missing for production use.

### SEC-015: Error handling can leak implementation details

- Severity: Medium
- File:
  - `backend/middleware/auth.js:12`
- Evidence:
  - JWT verification error message is returned to clients.
- Impact:
  - Helps attackers distinguish token failure modes.

### SEC-016: Mongoose models use broad `Object` and `Array` shapes

- Severity: Medium
- Files:
  - `backend/models/userModel.js`
  - `backend/models/orderModel.js`
- Impact:
  - Weak schema validation allows unexpected payloads to persist.

### SEC-017: No security headers

- Severity: Medium
- File:
  - `backend/server.js`
- Missing:
  - Helmet or equivalent security headers.
  - CSP for frontend deployments.

## Dependency Audit Results

### Backend Production Dependencies

`npm audit --omit=dev --json` reported:

- Total: 13 vulnerabilities
- High: 10
- Moderate: 2
- Low: 1
- Critical: 0

Notable packages:

- `bcrypt` via `@mapbox/node-pre-gyp` / `tar`: high severity path traversal/arbitrary overwrite advisories.
- `express` via `body-parser`, `path-to-regexp`, `qs`: high severity dependency chain advisories.
- `mongoose`: high severity NoSQL injection advisory related to `$nor` sanitization.
- `validator`: high severity/incomplete filtering advisories.
- `jws`: high severity HMAC signature verification advisory.

### Frontend Production Dependencies

`npm audit --omit=dev --json` reported:

- Total: 6 vulnerabilities
- Critical: 1
- High: 4
- Moderate: 1

Notable packages:

- `axios`: multiple high/moderate advisories including SSRF, DoS, prototype pollution, and header/request tampering.
- `form-data`: critical advisory for unsafe boundary generation.
- `react-router-dom` / `react-router`: XSS/open redirect advisories.
- `follow-redirects`: header leakage advisory.

### Admin Production Dependencies

`npm audit --omit=dev --json` reported:

- Total: 6 vulnerabilities
- Critical: 1
- High: 4
- Moderate: 1

Notable packages are similar to the frontend:

- `axios`
- `form-data`
- `react-router-dom`
- `react-router`
- `follow-redirects`

## Bad Environment Variable Usage

- MongoDB URI is hard-coded instead of using `MONGODB_URI`.
- Customer API URL is hard-coded in frontend source.
- Admin API URL is hard-coded in admin source.
- Stripe frontend redirect URL is hard-coded in backend source.
- `JWT_SECRET` and `STRIPE_SECRET_KEY` are present in `.env`.
- No `.env.example` documents required variables.
- No environment-specific config exists for development/staging/production.

## Authentication and Authorization Gaps

- No admin login.
- No roles.
- No route-level authorization for privileged backend actions.
- Customer auth injects `userId` into `req.body`, mixing trusted server data with client data.
- JWT token transport uses custom `token` header instead of standard `Authorization`.
- No token revocation strategy.

## Data Privacy Concerns

- All order addresses and phone numbers are available through unauthenticated `GET /api/order/list`.
- Order data is stored without field-level validation.
- Logs include request body data in `updateStatus`:
  - `backend/controllers/orderController.js:106`

## Security Priority List

1. Rotate exposed MongoDB/Stripe/JWT secrets.
2. Move secrets and URLs to environment variables.
3. Add admin authentication and authorization.
4. Replace Stripe redirect verification with signed webhooks.
5. Calculate order totals on the server.
6. Lock CORS to known frontend/admin origins.
7. Add validation and rate limiting.
8. Upgrade vulnerable dependencies.
9. Add secure upload restrictions.
10. Add token expiration and safer storage strategy.

