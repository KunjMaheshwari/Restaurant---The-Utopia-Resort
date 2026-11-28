# TESTING REPORT — THE UTOPIA RESORT & RESTAURANT

**Execution Date:** November 2026  
**Runtime:** Node.js v26.11.1 · npm 11.20.0

---

## 1. Automated Test Summary

| Suite | Framework | Files | Passed | Failed |
| --- | --- | --- | --- | --- |
| Backend API & Security (`backend/tests/api.test.js`) | Vitest 5 + Supertest + MongoDB Memory Server | 1 | **10** | 0 |
| Customer Frontend (`frontend/src/tests/app.test.jsx`) | Vitest 2 + React Testing Library + JSDOM | 1 | **3** | 0 |
| Admin Console (`admin/src/tests/admin.test.jsx`) | Vitest 2 + React Testing Library + JSDOM | 1 | **2** | 0 |
| **Total** | | **3** | **15** | **0** |

---

## 2. Verified Test Cases

### Backend API & Security (`cd backend && npm test`)
1. `GET /api/health` returns `200 OK` with live MongoDB connection status.
2. `POST /api/user/login` rejects invalid credentials with `401`.
3. `POST /api/user/admin/login` blocks non-admin customers with `403`.
4. Unauthenticated and customer-role requests to `/api/order/list`, `/api/order/analytics`, and `/api/food/remove` are blocked (`401` / `403`).
5. Authenticated admin can update dish price/availability (`PUT /api/food/:id`) and delete dishes (`POST /api/food/remove`).
6. Cart endpoints (`add`, `get`, `remove`, `clear`) persist accurately per user.
7. `POST /api/order/placecod` computes authoritative pricing strictly from MongoDB `foodModel` (ignoring tampered client `amount` and `price`) and deduplicates repeat submissions via `idempotencyKey`.
8. `POST /api/order/verify` rejects spoofed `{ success: "true" }` requests lacking a verified Stripe checkout session (`400`), keeping `payment: false`.
9. `GET /api/order/analytics` returns real sales and order counts, and `POST /api/order/status` updates order status to `Delivered`.
10. `POST /api/reservations` validates and stores customer inquiries (`pending`) while restricting `GET /api/reservations` to admins.

### Customer Frontend (`cd frontend && npm test`)
1. Renders official brand (`THE UTOPIA RESORT`), hero, all 5 room categories (`Suite Room`, `Premier Room`, `Cottage Family Room`, `Deluxe Room`, `Interconnected Room`), and verified phone/emails (`+91-8982249102`, `utopiasanchi@gmail.com`, `vijaykulsanchi@gmail.com`).
2. Loads menu items from `/api/food/list`, filters via smart search, adds dishes to cart, updates cart badge, and persists cart to `localStorage`.
3. Filters official gallery by category (`Pool`) and opens accessible fullscreen lightbox dialog.

### Admin Console (`cd admin && npm test`)
1. Blocks unauthenticated access and presents `Utopia Admin Console` sign-in form.
2. Authenticates admin user and renders live operational metrics and popular dishes.

---

## 3. Production Build & Asset Verification
- `cd frontend && npm run build`: **PASSED** (code-split chunks for `Cart`, `PlaceOrder`, `MyOrders`, `Verify`; zero build errors).
- `cd admin && npm run build`: **PASSED** (zero build errors).
- Official asset extraction: **27/27** verified official images downloaded from `https://theutopiaresort.com/` into `frontend/public/assets/` with 0 failures.
