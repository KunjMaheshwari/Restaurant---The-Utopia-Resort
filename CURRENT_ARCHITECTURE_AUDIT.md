# Current Architecture Audit — The Utopia Resort & Restaurant

**Audit Date:** 2026-12-25  
**Repository:** `https://github.com/KunjMaheshwari/Restaurant---The-Utopia-Resort`  
**Baseline Commit:** `b6e310d305bc25c5a55f49f0485d3694345436e0`

## 1. Existing Stack & Layout
- **Backend (`backend/`)**: Node.js >=20 (ESM), Express 4.18, Mongoose 8.1 (MongoDB Atlas), Helmet 8, CORS allowlist, `express-rate-limit`, `bcrypt`, `jsonwebtoken`, `resend` 6, `nodemailer`, `stripe` (disabled in `PROTOTYPE_MODE=true`), `vitest` + `supertest` + `mongodb-memory-server`.
- **Customer Frontend (`frontend/`)**: React 18, Vite 5, React Router 6, Axios, Lucide icons, Motion, Light/Dark theme (`ThemeContext`), Vitest + React Testing Library, Playwright E2E.
- **Admin Dashboard (`admin/`)**: React 18, Vite 5, React Router 6, Axios, Lucide icons, Light/Dark theme, responsive sidebar drawer, Vitest + React Testing Library.
- **Deployment**: Vercel (customer & admin SPAs), Render (`utopia-resort-api` free tier), MongoDB Atlas (`utopia-resort-prototype`).

## 2. Reusable Strengths Already Implemented
1. Centralized `PROTOTYPE_MODE` safety default (`process.env.PROTOTYPE_MODE !== 'false'`).
2. Email OTP authentication via Resend (`otpChallengeModel.js`, `otpService.js`, `emailService.js`, `LoginPopup.jsx`) with 6-digit CSPRNG codes, HMAC-SHA256 hashing, single-use atomic consumption, 5-attempt limit, 60s resend cooldown, TTL cleanup, and anti-enumeration responses.
3. Access/refresh JWT lifecycle with `jti` revocation (`revokedTokenModel.js`), `tokenVersion` bump on logout-all, and atomic refresh-token rotation.
4. Direct UPI QR ordering with UTR validation, atomic partial unique index (`uniq_active_upi_utr`), manual admin verify/reject endpoints, and customer UTR resubmission.
5. Global NoSQL injection / prototype pollution sanitizer (`sanitizeRequest`) and request correlation ID (`X-Request-Id`).
6. Comprehensive baseline tests (10 backend suites, frontend suite, admin suite).

## 3. Defects, Risks & Technical Debt Identified

| # | Area | Severity | Finding |
|---|---|---|---|
| 1 | Revenue Accounting (`dashboardService.js`) | **High** | `upiRevenue` summed ALL non-cancelled `UPI_QR` orders including `pending`, `submitted`, and `rejected` payments. `codRevenue` summed unpaid pending COD orders. Violates payment integrity rules. |
| 2 | Room Booking Workflow | **High** | Only `stayInquiryModel` (`bookingType: 'inquiry_only'`) exists. Missing `Room`, `RoomAvailability`, `RoomBooking`, `RoomBookingGuest`, `RoomBookingStatusHistory`, booking references, inventory conflict prevention, pricing/tax breakdown, payment tracking, CSV export, and dedicated admin Room Bookings view. |
| 3 | Admin Authentication | **High** | `loginAdmin` strictly required `validator.isEmail(email)` and `AdminLogin.jsx` used `type="email"`. No `username` field on `userModel`, no `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` env-based provisioning, and no account-level brute-force lockout (`loginFailedAttempts` / `loginLockedUntil`). |
| 4 | Food Order Management | **Medium** | `orderModel` lacked `orderReference`, `discount`, `specialInstructions`, and `adminNotes`. Status enum used only legacy `'Food Processing'` / `'Out for delivery'` instead of full kitchen lifecycle (`Pending`, `Confirmed`, `Preparing`, `Ready`, `Out for Delivery`, `Delivered`, `Cancelled`). Admin Orders page lacked CSV export, payment-status filter, order-reference search, inline notes, and revenue KPI strip. |
| 5 | Notifications (`notificationService.js`) | **Medium** | Separate SMTP-only notification pipeline while `emailService.js` used Resend only for OTPs. Lacked Resend-first unified transport, event deduplication, and room booking / admin alert templates. |
| 6 | Structured Logging (`logger.js`) | **Medium** | `REDACTED_KEYS` did not explicitly include `otp`, `otphash`, `resend_api_key`, `admin_password_hash`, or `apikey`. |
| 7 | Operational Readiness | **Low** | Missing dedicated `/api/ready` readiness endpoint and shared CSV formula-injection neutralization utility. |
| 8 | Date-Fragile Baseline Tests | **Low** | 3 tests in `backend/tests/api.test.js` used hardcoded dates that failed once calendar date moved past them (`2026-12-25`). |
| 9 | Dependency Advisories | **Low** | `npm audit` reported advisories in legacy indirect deps (e.g., `express` 4 / `multer` 1 / `vite` 5 / `vitest` 2); avoid breaking major upgrades mid-release without separate migration. |

## 4. Unused / Duplicated Logic Notes
- `orderController.js` `getOrderAnalytics` duplicates aggregation logic already in `dashboardService.js`. Both will be aligned around strict revenue separation (collected revenue vs pending payments).
- `StayInquiries` stays preserved for backward compatibility while dedicated `RoomBookings` becomes the canonical booking-request workflow.
- Legacy `user/register` and `user/login` password routes remain intact to guarantee compatibility with existing customer accounts.
