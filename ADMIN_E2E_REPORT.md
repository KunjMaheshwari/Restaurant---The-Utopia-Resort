# ADMIN APPLICATION E2E REPORT — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026  
**Execution Mode**: Live headed Chromium via Playwright (`npx playwright test --headed`) against live isolated backend (`http://127.0.0.1:4001`) and admin console (`http://127.0.0.1:4174`).

---

## 1. Admin Workflows Verified End-to-End

| Workflow | Endpoint(s) Exercised | Result |
|---|---|---|
| RBAC Gate: Customer Account Rejected on Admin Login (`e2e-customer@example.com`) | `POST /api/user/admin/login` (`403`) | ✅ Blocked as expected |
| Admin Authentication (`qa-admin@theutopiaresort.com`) | `POST /api/user/admin/login`, `GET /api/user/me` | ✅ Passed |
| Live Dashboard Analytics (`₹690` non-cancelled sales verified) | `GET /api/order/analytics` | ✅ Passed (`admin-dashboard-1440.png`) |
| Order Management (`/orders`) | `GET /api/order/list` | ✅ Passed (`Paneer Tikka Masala × 2` visible) |
| Menu Items Catalog (`/list`) | `GET /api/food/list` | ✅ Passed (seeded & `/assets/...` images resolved) |
| Table Reservations (`/reservations`) | `GET /api/reservations` | ✅ Passed (`E2E Diner` visible) |
| Weddings & Events (`/events`) | `GET /api/events/inquiries` | ✅ Passed (`E2E Wedding Host` visible) |
| Contact Desk (`/contacts`) | `GET /api/contact` | ✅ Passed (`E2E Contact Guest` visible) |
| Stay Inquiries (`/stays`) | `GET /api/accommodation/inquiries` | ✅ Passed (`E2E Stay Guest` visible) |
| Customer Directory & Account Status Toggle (`/customers`) | `GET /api/admin/customers`, `PATCH /api/admin/customers/:id/status` | ✅ Passed (`Active` → `Suspended` → `Active`) |

---

## 2. Backend-Verified Admin Operations (Automated Suite)
- Menu dish creation with multipart PNG magic-byte upload, edit, availability toggle, and deletion (`api.test.js`, `reliability.test.js`).
- Order status transitions (`Food Processing` → `Out for delivery` → `Delivered` / `Cancelled`) with atomic concurrency lock (`api.test.js`, `hospitality-and-admin.test.js`, `reliability.test.js`).
- Unified resort dashboard analytics (`GET /api/admin/dashboard`) with date-range filtering (`hospitality-and-admin.test.js`).
- Admin-only creation of new administrator accounts (`POST /api/admin/users/admin`) (`auth.test.js`).
