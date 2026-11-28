# Playwright End-to-End Test Report

**Date**: 2026-11-29  
**Test Spec**: [frontend/e2e/utopia.spec.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/e2e/utopia.spec.js)  
**Execution Command**: `npx playwright test --headed`  
**Isolated Test Stack**:
- Backend: `node backend/scripts/startTestServer.js` (`http://127.0.0.1:4001`, isolated `utopia_resort_e2e_test` in-memory MongoDB)
- Customer Frontend: `npx vite preview --host 127.0.0.1 --port 4173`
- Admin Console: `npx vite preview --host 127.0.0.1 --port 4174`

---

## 1. Execution Summary

| Suite | Passed | Failed | Blocked | Duration |
| --- | --- | --- | --- | --- |
| **Test 1 — Visual, Responsive & Route QA (5 Viewports × 10 Routes + Refresh/History/404)** | **1** | 0 | 0 | `44.0s` |
| **Test 2 — Full End-to-End Customer Workflows (Stay, COD, UPI QR, Reservations, Weddings, Contact, Lightbox, Email OTP)** | **1** | 0 | 0 | `23.8s` |
| **Test 3 — Full End-to-End Admin Console Workflows (RBAC, Dashboard, Orders, UPI Verify, Menu, Inquiries, Customer Activity)** | **1** | 0 | 0 | `1.8s` |
| **Total** | **3 / 3** | **0** | **0** | **`1.2m`** |

---

## 2. Viewports Verified (Zero Horizontal Overflow & Zero Broken Images)

1. **Desktop**: `1440 × 900` (`scrollWidth <= innerWidth`, `0` broken images, `0` uncaught `pageerror`s)
2. **Laptop**: `1280 × 800` (`scrollWidth <= innerWidth`, `0` broken images)
3. **Tablet**: `768 × 1024` (`scrollWidth <= innerWidth`, `0` broken images)
4. **Mobile**: `390 × 844` (`scrollWidth <= innerWidth`, mobile navigation drawer open/close verified)
5. **Small Mobile**: `360 × 800` (`scrollWidth <= innerWidth`, `0` broken images)

---

## 3. End-to-End Journeys Executed Against Live Backend + MongoDB

### Customer Application (`http://127.0.0.1:4173`)
1. Homepage Prototype Banner (`DEMO WEBSITE — Prototype for The Utopia Resort`), 3D hero tilt interaction, and zero external redirects (`theutopiaresort.com`, `resavenue.com`, `wa.me`, live `tel:`).
2. Hard refresh (`page.reload()`), browser `goBack()`/`goForward()`, and invalid URL redirect (`/invalid-nonexistent-route-404` → `/`).
3. Stay inquiry submission on `/stay` (`POST /api/accommodation/inquiries`).
4. Menu search (`Paneer`), cart `+`/`-` steppers, password account creation, COD checkout (`POST /api/order/placecod` → `₹690.00` on `/myorders`), and eligible order cancellation (`POST /api/order/:id/cancel`).
5. Direct UPI QR checkout (`POST /api/order/placeupi`), Demo UPI QR Placeholder & required verification notice assertion, synthetic UTR `412345678901` submission, `/myorders` (`UPI Submitted · Pending Verification`), and `/profile` (`My Recent Orders & Payments`).
6. Table reservation submission on `/dining` + customer reservation cancellation on `/profile`.
7. Wedding consultation submission on `/weddings` (`POST /api/events/inquiries`).
8. Concierge message submission on `/contact` (`POST /api/contact`).
9. Gallery category filtering + Lightbox `ArrowRight`, `ArrowLeft`, and `Escape` keyboard navigation.
10. Logout JWT revocation + **Email OTP Passwordless Sign-In** (`Send OTP` → countdown timer → dev mock OTP retrieval → `Verify OTP` → `Email Verified` badge on `/profile`).

### Admin Console (`http://127.0.0.1:4174`)
1. Prototype notice banner (`DEMO ADMIN CONSOLE — Prototype Mode`).
2. RBAC verification: regular customer credentials rejected from Admin Console.
3. QA Demo Admin login → Dashboard (`₹690` order + unified resort KPIs).
4. Orders list → UPI Payments (`/payments`) → atomic `Verify` of UTR `412345678901` → `verified` filter + `By qa-admin@theutopiaresort.example.com` audit trail.
5. Menu Items (`/list`), Table Reservations (`/reservations`), Weddings & Events (`/events`), Contact Desk (`/contacts`), Stay Inquiries (`/stays`).
6. Customers (`/customers`) → Customer Activity detail modal (`Total Orders`) → Suspend & Reactivate account toggle.
