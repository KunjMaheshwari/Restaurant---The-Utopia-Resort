# CROSS-APPLICATION DEFECTS LOG — PHASE 4 INTEGRATION AUDIT

**Date**: November 2026

---

## Resolved Cross-Application Defects

| ID | Severity | Components | Defect Description | Fix Applied | Verification |
|---|---|---|---|---|---|
| INT-01 | **High** | `frontend/ContactPage.jsx`, `admin/Contacts.jsx`, `admin/App.jsx`, `admin/Sidebar.jsx` | Customer Contact page posted to `/api/events/inquiries` with UTC date (`toISOString().split('T')[0]`, which fails between 00:00–05:30 IST) instead of the dedicated `/api/contact` endpoint, and Admin had no Contact Desk view. | Rewired `ContactPage.jsx` to `POST /api/contact` (with optional auth header) and added `Contacts.jsx` (`/contacts`) in Admin Console wired to `GET /api/contact` and `PATCH /api/contact/:id/status`. | Headed Playwright E2E (`E2E Contact Guest` persisted & visible in Admin Contact Desk) |
| INT-02 | **High** | `frontend/MyOrders.jsx` | Customer SPA lacked UI control to cancel eligible `Food Processing` orders even though `POST /api/order/:id/cancel` existed on the backend. | Added `Cancel Order` action for `Food Processing` orders wired to `POST /api/order/:id/cancel` with toast & list refresh. | Headed Playwright E2E (placed & cancelled 2nd COD order) |
| INT-03 | **High** | `frontend/BookingInquiryForm.jsx`, `StayPage.jsx`, `WeddingEvents.jsx`, `ProfilePage.jsx` | Inquiry forms did not attach the customer's `token` header when signed in, and `ProfilePage.jsx` did not show reservation/stay inquiry history or reservation cancellation; `BookingInquiryForm.jsx` also used UTC date for `getTodayISO()`. | Attached optional `token` header on all 3 forms, fixed `getTodayISO()` to local date, and wired `ProfilePage.jsx` to `GET /api/user/history` + `PATCH /api/reservations/:id/cancel`. | Headed Playwright E2E (submitted reservation → viewed & cancelled on `/profile`) |
| INT-04 | **Medium** | `admin/Customers.jsx` | Admin customer directory was read-only and did not display `orderCount`, `totalSpent`, or account suspension toggle (`PATCH /api/admin/customers/:id/status`). | Added order/spend column and `Active`/`Suspended` status toggle button (disabled for self) wired to `PATCH /api/admin/customers/:id/status`. | Headed Playwright E2E (`Active` → `Suspended` → `Active`) |
| INT-05 | **Medium** | `admin/List.jsx` | Admin menu table prefixed `/assets/...` image paths with `${url}/images/`, producing broken image URLs (`/images//assets/...`). | Updated `src` resolver to keep root-relative `/` paths as-is alongside `http(s)` URLs. | Headed Playwright E2E + Admin build |
| INT-06 | **Low** | `backend/scripts/startTestServer.js` | Isolated E2E server did not call `syncIndexes()` on startup and omitted `5173`/`5174` from `ALLOWED_ORIGINS`. | Added `syncIndexes()` for core models and included `5173`/`5174` in `ALLOWED_ORIGINS`. | Headed Playwright E2E |

---

## Remaining Unresolved / Future Enhancement Items (Low / Informational)
1. **Silent Refresh Token Interceptor (Low)**: Backend `POST /api/user/refresh` is implemented and tested, while `frontend/` and `admin/` currently use 7-day access tokens and clear session on `401`. Adding an Axios 401 refresh-retry interceptor is optional for future UX polish.
2. **Email Verification & Password Reset Frontend Pages (Informational)**: Backend endpoints (`/api/user/verify-email`, `/api/user/forgot-password`, `/api/user/reset-password`) are implemented and tested; dedicated frontend UI routes for those flows can be added when SMTP is provisioned in production.
3. **Live Cloud Production E2E (Pending Infrastructure)**: Live integration against deployed Render + MongoDB Atlas + Vercel services has not been run yet because external cloud credentials are not provisioned in this workspace.
