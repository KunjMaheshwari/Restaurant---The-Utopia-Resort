# Testing Audit

This audit covers testing quality across `frontend`, `admin`, and `backend`. It is based on repository inspection for test files, test scripts, test dependencies, and critical application flows. No tests or code changes were created.

## Executive Summary

The project currently has effectively no automated test coverage. No test files, test scripts, test framework configuration, or testing dependencies were found. Build and lint scripts exist for frontend/admin, but no automated tests exist for backend APIs, frontend UI, admin UI, database behavior, authentication, payment flow, file uploads, or end-to-end ordering.

Testing quality score: **0.5 / 10**

The application implements commerce-critical flows without a test safety net:

- User registration/login.
- JWT-protected cart operations.
- Order placement.
- Stripe checkout session creation.
- Payment verification.
- Cash-on-delivery orders.
- Admin food management.
- Admin order status updates.
- File uploads.

## 1. Existing Tests

## Test Files

No test files were found.

Search included:

- `*test*`
- `*spec*`
- `__tests__`
- `jest.config.*`
- `vitest.config.*`
- `playwright.config.*`
- `cypress.config.*`

Result:

```text
No matching test files or configs found.
```

## Test Scripts

### Backend

`backend/package.json` contains:

```json
{
  "scripts": {
    "server": "nodemon server.js"
  }
}
```

No `test` script exists.

### Frontend

`frontend/package.json` contains:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint . --ext js,jsx --report-unused-disable-directives --max-warnings 0",
    "preview": "vite preview"
  }
}
```

No `test` script exists.

### Admin

`admin/package.json` contains:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint . --ext js,jsx --report-unused-disable-directives --max-warnings 0",
    "preview": "vite preview"
  }
}
```

No `test` script exists.

## Testing Dependencies

No testing libraries were found in package manifests.

Missing examples:

- Vitest
- Jest
- React Testing Library
- Playwright
- Cypress
- Supertest
- MSW
- MongoDB Memory Server
- Sinon
- Nock

## 2. Missing Test Coverage

## Backend Coverage Missing

- User registration.
- User login.
- JWT generation.
- JWT verification middleware.
- Missing/invalid token behavior.
- Cart get/add/remove behavior.
- Food list/add/remove behavior.
- Image upload behavior.
- Order list.
- User order history.
- Stripe checkout order placement.
- COD order placement.
- Order status update.
- Payment verification.
- Database model validation.
- Error paths and invalid payloads.
- Authorization boundaries.

## Frontend Coverage Missing

- App routing.
- Homepage menu rendering.
- Category filtering.
- Food item add/remove controls.
- Cart totals.
- Login/register modal behavior.
- Token storage/hydration.
- Checkout route guard.
- Delivery form submission.
- Payment method switching.
- Stripe redirect handling.
- My orders rendering.
- Error/loading/empty states.
- Mobile behavior.
- Accessibility interactions.

## Admin Coverage Missing

- Add food form.
- Image preview/upload.
- Food list fetch and deletion.
- Order list rendering.
- Order status update.
- Admin route rendering.
- Error handling for API failures.

## Database Coverage Missing

- Mongoose model required fields.
- Unique email behavior.
- Cart object persistence.
- Order defaults.
- Status/payment defaults.
- Invalid ObjectId handling.
- Concurrent cart updates.
- Order/cart consistency.

## 3. Critical Untested Flows

These flows should be considered production-critical.

## Authentication Flow

Untested scenarios:

- Successful registration returns JWT.
- Duplicate email returns expected error.
- Invalid email returns expected error.
- Weak password returns expected error.
- Successful login returns JWT.
- Invalid password fails.
- Missing email/password behavior.
- JWT middleware accepts valid token.
- JWT middleware rejects missing/invalid token.

Risk:

- Login and protected requests can silently regress.

## Cart Flow

Untested scenarios:

- Add first item to cart.
- Increment existing item.
- Remove item.
- Remove item at quantity `1`.
- Load cart after login.
- Cart persists across sessions.
- Invalid item ID behavior.
- Concurrent rapid add/remove behavior.

Risk:

- Cart quantities can become wrong or inconsistent between frontend and backend.

## Checkout and Order Flow

Untested scenarios:

- Checkout requires authentication.
- Empty cart cannot place order.
- COD order creates order and clears cart.
- Stripe order creates order and checkout session.
- Stripe failure does not corrupt state.
- Order amount matches expected total.
- User order history returns only the user's orders.

Risk:

- Users can place invalid orders or lose cart state.

## Payment Flow

Untested scenarios:

- Stripe session creation request shape.
- Stripe API failure handling.
- Payment verification success path.
- Payment verification failure path.
- Direct `/verify` access with missing params.
- Forged success payload behavior.

Risk:

- Payment and order state can become incorrect.

## Admin Flow

Untested scenarios:

- Add food with valid image.
- Add food without image.
- Remove existing food.
- Remove invalid/missing food.
- List all orders.
- Update order status.
- Invalid status behavior.

Risk:

- Admin operations can break menu and order management.

## File Upload Flow

Untested scenarios:

- Valid image upload.
- Missing file.
- Oversized file.
- Invalid MIME type.
- Filename handling.
- Image deletion when food is removed.
- Orphaned file behavior when DB save/delete fails.

Risk:

- Runtime errors, bad files, and inconsistent image/database state.

## 4. API Testing Status

Current API testing status: **None**

No Supertest, Postman collection, REST client collection, or integration test suite exists.

Recommended API test coverage:

| Area | Tests |
| --- | --- |
| Health | `GET /` returns API working response. |
| User | Register, login, duplicate email, invalid email, weak password. |
| Auth middleware | Missing token, invalid token, valid token. |
| Food | List, add with image, add missing fields, remove, remove invalid ID. |
| Cart | Get empty cart, add item, increment item, remove item, auth required. |
| Orders | Place COD, place Stripe, list user orders, list admin orders, status update. |
| Payment | Verify success, verify failure, invalid order ID. |
| Error handling | Invalid payloads and database failures where mockable. |

Recommended tools:

- `vitest` or `jest`
- `supertest`
- `mongodb-memory-server`
- `sinon` or `vi.mock`
- Stripe client mocks

## 5. UI Testing Status

Current UI testing status: **None**

No React Testing Library, Cypress, Playwright, or component tests exist.

Recommended customer frontend UI tests:

- Navbar renders sign-in button when logged out.
- Navbar renders profile dropdown when token exists.
- Login popup switches between login/register.
- Login form calls API and stores token.
- Food grid renders fetched items.
- Category filter changes visible food.
- Add/remove cart controls update quantity.
- Cart total reflects item quantities and delivery charge.
- Checkout redirects unauthenticated users to cart.
- Payment method selection changes submit behavior.
- My Orders renders order rows.
- Verify page calls verification API and navigates correctly.

Recommended admin UI tests:

- Sidebar navigation renders pages.
- Add form validates missing image.
- Add form posts `FormData`.
- List page fetches and displays food.
- Remove action calls API and refreshes list.
- Orders page fetches and displays orders.
- Status dropdown posts update.

Recommended tools:

- Vitest
- React Testing Library
- Testing Library user-event
- MSW for API mocking
- jest-dom matchers

## 6. Integration Testing Status

Current integration testing status: **None**

Missing integration layers:

- Frontend to API contract.
- Admin to API contract.
- Backend to MongoDB.
- Backend to Stripe.
- File upload to local filesystem.
- Auth middleware across protected routes.
- Order creation plus cart clearing.

Recommended integration tests:

1. Register -> login -> add to cart -> place COD order -> fetch my orders.
2. Register -> add to cart -> place Stripe order with mocked Stripe session.
3. Admin add food -> customer food list includes it.
4. Admin remove food -> customer food list excludes it.
5. Admin update order status -> customer order status changes.
6. Invalid token cannot access cart/order routes.
7. Missing/invalid image upload fails safely.

## 7. Suggested Testing Strategy

## Testing Pyramid

Recommended split:

- 50% unit tests
- 30% integration/API tests
- 15% UI/component tests
- 5% end-to-end smoke tests

Because this app has payment and order flows, integration and E2E coverage should be prioritized early.

## Phase 1: Baseline Safety

Add minimal test infrastructure:

- Backend: Vitest + Supertest.
- Frontend/Admin: Vitest + React Testing Library.
- E2E: Playwright.
- API mocks: MSW.
- Test DB: MongoDB Memory Server.

Add scripts:

```json
{
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage"
}
```

## Phase 2: Backend API Contract Tests

Start with backend because it holds security and data integrity risk:

- Auth endpoints.
- Auth middleware.
- Cart endpoints.
- Order endpoints.
- Food endpoints.
- Error responses.

Mock:

- Stripe.
- File uploads where needed.

Use:

- Isolated in-memory MongoDB.
- Test-specific environment variables.

## Phase 3: Frontend Component and Flow Tests

Cover:

- Login popup.
- StoreContext behavior.
- Food display.
- Cart page.
- Checkout page.
- Verify page.
- My orders page.

Use MSW to mock backend responses.

## Phase 4: Admin Tests

Cover:

- Add food form.
- List food page.
- Orders page.
- Status update behavior.

Use MSW and user-event.

## Phase 5: E2E Smoke Tests

Use Playwright against local dev servers and test backend.

Critical smoke journeys:

1. Customer can register/login.
2. Customer can browse menu and add item to cart.
3. Customer can place COD order.
4. Customer can view order history.
5. Admin can add food.
6. Admin can update order status.

Stripe E2E should use Stripe test mode or mocked backend session response.

## Phase 6: CI Enforcement

Add CI gates:

```bash
npm ci
npm run lint
npm run build
npm test
npm audit --omit=dev
```

Run separately for:

- `backend`
- `frontend`
- `admin`

## 8. Recommended Tools / Frameworks

## Backend

| Tool | Purpose |
| --- | --- |
| `vitest` | Fast test runner for ESM projects. |
| `supertest` | HTTP API testing against Express app. |
| `mongodb-memory-server` | Isolated MongoDB for integration tests. |
| `vi.mock` / Sinon | Mock Stripe and filesystem behavior. |
| `nyc` or Vitest coverage | Coverage reporting. |

## Frontend/Admin

| Tool | Purpose |
| --- | --- |
| `vitest` | Unit/component test runner. |
| `@testing-library/react` | React component tests. |
| `@testing-library/user-event` | Realistic user interactions. |
| `@testing-library/jest-dom` | DOM assertions. |
| `msw` | API mocking for browser/component tests. |
| `axe-core` / `jest-axe` | Accessibility assertions. |

## End-to-End

| Tool | Purpose |
| --- | --- |
| `playwright` | Browser E2E tests across Chromium/WebKit/Firefox. |
| Playwright trace viewer | Debugging failed E2E tests. |

## API Contract / Manual Support

| Tool | Purpose |
| --- | --- |
| OpenAPI/Swagger | API contract documentation and validation. |
| Postman/Bruno/Insomnia | Manual API verification collections. |

## 9. Production-Critical Scenarios Missing

## Security-Critical

- Unauthenticated users cannot access protected cart/order routes.
- Non-admin users cannot add/remove food or update order status.
- Users cannot view other users' orders.
- Invalid JWTs are rejected.
- Expired JWTs are rejected once expiration is added.
- Brute-force login is rate-limited once rate limiting is added.
- Upload endpoint rejects non-image files once upload validation is added.

## Payment-Critical

- Stripe webhook marks only genuinely paid orders as paid.
- Forged frontend `success=true` cannot mark orders paid.
- Stripe session creation failure does not clear cart.
- Duplicate payment/order callbacks are idempotent.
- Cancelled payment leaves order/cart in expected state.

## Data-Critical

- Order total is calculated server-side.
- Client cannot reduce item price.
- Deleted food items do not break cart/order rendering.
- Concurrent cart updates produce correct final quantity.
- Food removal handles missing image files safely.
- Invalid object IDs return controlled errors.

## UX-Critical

- Slow API responses show loading states.
- API failures show recoverable errors.
- Empty cart has a clear empty state.
- No orders has a clear empty state.
- Mobile checkout remains usable.
- Keyboard users can complete login and checkout.

## Admin-Critical

- Admin dashboard requires authentication.
- Admin can add food with valid image.
- Admin cannot upload invalid file types.
- Admin order status update persists and appears in customer view.
- Admin cannot set unsupported order status.

## Recommended Minimum Release Gate

Before production, the project should have at least:

- Backend API tests for all routes.
- Integration tests for auth/cart/order/payment paths.
- Component tests for checkout, cart, login, and admin order update.
- Playwright smoke test for register -> cart -> COD order -> my orders.
- CI that blocks merge/deploy on failing tests.
- Coverage threshold for critical backend modules.

Suggested initial coverage target:

| Layer | Minimum Target |
| --- | ---: |
| Backend controllers/middleware | 80% |
| Backend critical flows | 90% scenario coverage |
| Frontend critical components | 70% |
| E2E smoke flows | 5-8 high-value scenarios |

## Final Assessment

Testing maturity: **Prototype only**

The current codebase has no automated tests. That is the main engineering safety gap after security. The first testing investment should focus on backend API/integration tests because the highest-risk bugs are in authentication, order creation, payment verification, file upload, and admin authorization. After that, add frontend/admin component tests and a small Playwright smoke suite for full user journeys.

