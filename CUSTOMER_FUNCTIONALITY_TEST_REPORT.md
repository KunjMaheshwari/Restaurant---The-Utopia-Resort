# Customer Functionality Test Report

**Date**: 2026-11-29  
**Test Suites Executed**:
- `cd frontend && npm test` → **8/8 passed** (`0` failed, `0` blocked)
- `cd backend && npm test` → **63/63 passed** across 8 test files (`0` failed, `0` blocked)
- `cd frontend && npx playwright test --headed` → **3/3 passed** across 5 viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`)

---

## Functional Area Verification Matrix

| Area | Scenarios Verified | Status | Evidence |
| --- | --- | --- | --- |
| **A. Homepage** | Loads cleanly, Prototype Banner visible, 3D tilt hero image, 5 room cards, zero broken images, zero horizontal overflow, mobile drawer navigation, zero external redirects (`theutopiaresort.com`, `resavenue.com`, `wa.me`, live `tel:`) | **PASSED** | `app.test.jsx`, `utopia.spec.js` |
| **B. Navigation & Routing** | All 12 routes (`/`, `/stay`, `/dining`, `/experiences`, `/weddings`, `/gallery`, `/contact`, `/profile`, `/cart`, `/order`, `/myorders`, `/verify`), direct URL navigation, hard browser refresh (`page.reload()`), `goBack()`/`goForward()`, unknown route redirect (`*` → `/`), local Vite preview SPA serving | **PASSED** *(Live Vercel `/stay` redeploy pending Vercel account login — see `VERCEL_DEPLOYMENT_REPORT.md`)* | `app.test.jsx`, `utopia.spec.js` |
| **C. Stay & Room Inquiries** | All 5 room categories (`Suite Room`, `Premier Room`, `Cottage Family Room`, `Deluxe Room`, `Interconnected Room`), sample tariffs, date range validation (past dates & invalid ranges rejected `400`), duplicate pending inquiry guard (`409`), guest & logged-in submission, profile & admin visibility | **PASSED** | `hospitality-and-admin.test.js`, `five-records-and-audit.test.js`, `utopia.spec.js` |
| **D. Dining & Menu** | 100% vegetarian dishes verified (`isVegetarian !== false`), category filter, live search, price display, unavailable dish badge & disabled Add button, cart `+`/`-` steppers, max 50 quantity guard, guest `localStorage` persistence & login merge | **PASSED** | `app.test.jsx`, `api.test.js`, `five-records-and-audit.test.js`, `utopia.spec.js` |
| **E. Cart & Checkout (COD + UPI QR)** | Empty cart copy (`Utopia Pure Vegetarian Restaurant`), subtotal + ₹50 delivery calculation, server-side price recalculation (ignores tampered client totals), idempotency key duplicate order protection, COD order placement, Direct UPI QR Demo Placeholder, required verification notice, valid/invalid/duplicate UTR checks (`400`/`409`), never auto-verified (`payment: false`, `paymentStatus: 'submitted'`) | **PASSED** | `upi.test.js`, `api.test.js`, `app.test.jsx`, `utopia.spec.js` |
| **F. Authentication & Email OTP** | Request 6-digit OTP, Prototype mock delivery (never exposed in public response), Verify OTP, 5-minute expiry, wrong OTP tracking, 5-attempt lockout (`429`), 60s resend cooldown (`429`), atomic single-use concurrency (`[200, 400]`), existing user login & history preservation, new customer creation (`role: 'customer'`), password login/register, refresh token rotation, logout `jti` revocation | **PASSED** *(Live Resend email send **BLOCKED** intentionally by `PROTOTYPE_MODE=true` & unverified sender domain)* | `otp.test.js`, `auth.test.js`, `app.test.jsx`, `utopia.spec.js` |
| **G. Customer Profile & History** | `/api/user/profile` & `/profile` page, email verification badge, profile update (`PATCH /api/user/me`), order history, single order (`GET /api/user/orders/:id`), strict cross-customer IDOR prevention (`404`), UTR resubmission on rejected UPI order, order & reservation cancellation | **PASSED** | `otp.test.js`, `upi.test.js`, `utopia.spec.js` |
| **H. Table Reservations** | Date/time/guest count validation, concurrent duplicate slot prevention (`409`), customer cancellation, history display, admin status updates | **PASSED** | `reliability.test.js`, `hospitality-and-admin.test.js`, `utopia.spec.js` |
| **I. Weddings & Events** | Required fields, future date validation, guest count bounds (`1–5000`), submission confirmation, customer & admin visibility | **PASSED** | `hospitality-and-admin.test.js`, `five-records-and-audit.test.js`, `utopia.spec.js` |
| **J. Contact Page** | Client & server validation, hidden `website` honeypot spam rejection, 10-minute duplicate submission cooldown (`429`), confirmation state, Admin Contact Desk visibility | **PASSED** | `five-records-and-audit.test.js`, `app.test.jsx`, `utopia.spec.js` |
| **K. Gallery & Experiences** | Category tabs (`All`, `Resort`, `Pool`, `Rooms`, `Restaurant`, `Wedding`), lightbox open, `ArrowRight`/`ArrowLeft` navigation, `Escape` close, Experiences pool/gardens/salon showcase & CTAs | **PASSED** | `app.test.jsx`, `utopia.spec.js` |
