# END-TO-END TEST REPORT — THE UTOPIA RESORT & RESTAURANT

**Execution Environment:** Live Express API (`127.0.0.1:4001`) backed by isolated `MongoMemoryServer`, live Customer Vite Preview (`127.0.0.1:4173`), live Admin Vite Preview (`127.0.0.1:4174`), Playwright headless Chromium.

---

## 1. Test Execution Summary

| Suite | Tool | Passed | Failed | Status |
| --- | --- | --- | --- | --- |
| Playwright Visual, 5-Viewport Matrix & Mobile Drawer | Playwright | 1 | 0 | **PASS** |
| Playwright Full Customer Journey (Stay, Dining, Cart, Auth, COD Order, Reservations, Weddings, Contact, Gallery) | Playwright | 1 | 0 | **PASS** |
| Playwright Full Admin Journey (RBAC Login, Live Dashboard ₹690, Orders, Reservations, Events, Stay Inquiries, Customers) | Playwright | 1 | 0 | **PASS** |
| Backend API & Security Integration (`backend/tests/api.test.js`) | Vitest + Supertest | 13 | 0 | **PASS** |
| Frontend Unit & Component Suite (`frontend/src/tests/app.test.jsx`) | Vitest + RTL | 5 | 0 | **PASS** |
| Admin Unit & Component Suite (`admin/src/tests/admin.test.jsx`) | Vitest + RTL | 2 | 0 | **PASS** |

---

## 2. Critical E2E Defect Caught & Resolved
- **P1 Checkout Redirect Race (`frontend/src/pages/PlaceOrder/PlaceOrder.jsx`)**: Calling `setCartItems({})` before `navigate('/myorders')` triggered `useEffect` (`subtotal === 0 -> navigate('/cart')`), bouncing customers back to `/cart` instead of `/myorders` right after placing a COD order. Fixed with `orderPlacedRef` guard and verified end-to-end in Playwright (order persisted in MongoDB, visible in `/myorders` as `Paneer Tikka Masala × 2 · ₹690.00` AND visible in Admin Dashboard & Orders).
