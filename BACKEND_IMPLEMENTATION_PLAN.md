# BACKEND IMPLEMENTATION PLAN — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026  
**Scope**: Complete, harden, test, document, and audit the Express.js + MongoDB backend (`backend/`) while preserving 100% backward compatibility with the existing customer frontend (`frontend/`) and admin panel (`admin/`).

---

## 1. Existing Backend Architecture Assessment

### Current Stack & Entry Points
- **Runtime**: Node.js (ES Modules), Express 4.18, Mongoose 8.1, Vitest 5 + Supertest + `mongodb-memory-server`.
- **Entry**: `backend/server.js` (env validation, MongoDB retry connection, graceful `SIGTERM`/`SIGINT` shutdown) → `backend/app.js` (`createApp()`).
- **Middleware**: `helmet`, `cors`, `compression`, `morgan`, `express-rate-limit`, `multer`, `auth.js` (JWT), `adminAuth.js` (RBAC), `errorHandler.js`.
- **Services**: `services/notificationService.js` (Nodemailer SMTP with `mock-log` fallback).

### Existing Modules & Preserved Client Contracts
| Module | Mounted Paths | Consumed By |
|---|---|---|
| Health & Docs | `GET /api/health`, `GET /api/docs.json` | Render health checks, monitoring |
| Auth & Users | `POST /api/user/{register,login,admin/login}`, `GET /api/user/me` | `frontend/`, `admin/` |
| Menu / Food | `GET /api/food/list`, `GET /api/menu`, `POST /api/food/add`, `PUT /api/food/:id`, `POST /api/food/remove`, `DELETE /api/menu/:id` | `frontend/`, `admin/` |
| Cart | `POST /api/cart/{get,add,remove,clear}` | `frontend/` |
| Orders & Payments | `POST /api/order/{place,placecod,verify,userorders,status,webhook}`, `GET /api/order/{list,analytics}` | `frontend/`, `admin/` |
| Reservations | `POST /api/reservations`, `GET /api/reservations`, `PATCH /api/reservations/:id/status` | `frontend/`, `admin/` |
| Weddings & Events | `POST /api/events/inquiries`, `GET /api/events/inquiries`, `PATCH /api/events/inquiries/:id/status` | `frontend/`, `admin/` |
| Accommodation | `GET /api/accommodation/rooms`, `POST /api/accommodation/inquiries`, `GET /api/accommodation/inquiries`, `PATCH /api/accommodation/inquiries/:id/status` | `frontend/`, `admin/` |
| Gallery | `GET/POST/DELETE /api/gallery` | Public & Admin |
| Admin | `GET /api/admin/customers` | `admin/` |

---

## 2. Identified Gaps & Risks

### Shared Infrastructure & Security
1. **NoSQL Injection Sanitization**: Missing global sanitization middleware to strip MongoDB operator keys (`$`, `.`) from `req.body`, `req.query`, and `req.params`.
2. **CORS Error Status Code**: Rejected CORS origins throw a generic `Error` without `statusCode`, resulting in HTTP `500` instead of `403`.
3. **Centralized Error Handling**: `errorHandler.js` does not normalize Mongoose `ValidationError`, `CastError`, duplicate key (`11000`), or JWT errors into clean 4xx responses.
4. **Structured Logging & Request Correlation**: No structured logger with sensitive field redaction or `X-Request-Id` header.
5. **Pagination**: Only `listOrders` is paginated; all other collection endpoints lack pagination metadata.

### Module-by-Module Gaps
- **A. Auth & Authorization**: Missing logout/token invalidation, refresh token rotation, forgot/reset password, email verification, profile update (`PATCH /api/user/me`), password change, account suspension enforcement, and admin-only user creation API.
- **B. Restaurant & Menu**: Missing `isVegetarian` & `dietaryTags` classification, `/categories` endpoint, pagination/price-range/featured/available filtering, and image URL safety validation.
- **C. Cart & Orders**: `addToCart` does not validate food existence/availability; missing `/api/cart/validate` pricing preview; missing configurable tax (`TAX_RATE_PERCENT`) calculation & line-item snapshots (`lineTotal`, `isVegetarian`); missing order cancellation (`POST /api/order/:id/cancel`), single order view (`GET /api/order/:id`), status transition validation & `statusHistory`, and status-change notifications; business logic should be extracted into `services/orderService.js`.
- **D. Reservations**: Missing past-date validation, time validation, duplicate booking prevention (`409`), customer reservation history (`GET /api/reservations/my`), customer cancellation, admin approval/rejection + notes + email notification, and pagination/filtering.
- **E. Resort Stay Management**: Missing rich room amenities/capacity & single room endpoint (`GET /api/accommodation/rooms/:id`), strict check-in/check-out (`checkOut > checkIn`, non-past `checkIn`, `nights` calculation), customer stay inquiry history (`GET /api/accommodation/inquiries/my`), admin pagination/filtering/notes, and status-change notifications — while strictly preserving the external ResAvenue booking boundary.
- **F. Wedding & Event Management**: Missing optional `venuePreference` and `budgetRange` fields, customer inquiry history (`GET /api/events/inquiries/my`), admin pagination/filtering/notes, and status-change notifications.
- **G. Contact & Customer Management**: Missing dedicated `contactModel` + `/api/contact` CRUD with spam prevention (honeypot + cooldown + rate limit); missing customer unified history (`GET /api/user/history`), admin customer detail (`GET /api/admin/customers/:id`), and customer account status toggle (`PATCH /api/admin/customers/:id/status`).
- **H. Admin Dashboard APIs**: `GET /api/order/analytics` only covers orders and has no date filtering; missing unified `GET /api/admin/dashboard` with revenue, orders, reservations, weddings, stay inquiries, contacts, customers, recent activity, and date-range filtering.

---

## 3. Implementation Sequence (Incremental Commits)

1. **Module 1 — Core Infrastructure, Security & Auth**
   - `utils/AppError.js`, `utils/logger.js`, `utils/pagination.js`, `middleware/sanitize.js`, `middleware/optionalAuth.js`, hardened `middleware/errorHandler.js` & `app.js`.
   - `models/revokedTokenModel.js`, upgraded `models/userModel.js`, `services/authService.js`, `controllers/userController.js`, `routes/userRoute.js`, `middleware/auth.js`, `middleware/adminAuth.js`.
2. **Module 2 — Restaurant Menu, Cart & Order Lifecycle**
   - Upgraded `models/foodModel.js`, `controllers/foodController.js`, `routes/foodRoute.js`.
   - Upgraded `controllers/cartController.js`, `routes/cartRoute.js`.
   - New `services/orderService.js`, upgraded `models/orderModel.js`, `controllers/orderController.js`, `routes/orderRoute.js`.
3. **Module 3 — Reservations, Stay Inquiries, Weddings/Events & Contact**
   - Upgraded `models/reservationModel.js`, `controllers/reservationController.js`, `routes/reservationRoute.js`.
   - Upgraded `models/stayInquiryModel.js`, `controllers/accommodationController.js`, `routes/accommodationRoute.js`.
   - Upgraded `models/eventInquiryModel.js`, `controllers/eventController.js`, `routes/eventRoute.js`.
   - New `models/contactModel.js`, `controllers/contactController.js`, `routes/contactRoute.js`.
4. **Module 4 — Admin Dashboard & Customer Management APIs**
   - New `services/dashboardService.js`, upgraded `controllers/adminController.js`, `routes/adminRoute.js`, `app.js` (`/api/docs.json` updated).
5. **Module 5 — Comprehensive Backend Test Suite**
   - Unit tests for services (`orderService`, `authService`, `dashboardService`, utilities).
   - Full integration test suites for Auth, Menu/Cart/Orders/Stripe webhooks, Reservations/Stay/Weddings/Contact, Admin Dashboard & Customers, Security/NoSQL sanitization, and DB error handling.
6. **Module 6 — Complete Backend Documentation & Final Audit**
   - `BACKEND_API_DOCUMENTATION.md`, `BACKEND_ARCHITECTURE.md`, `BACKEND_TEST_REPORT.md`, `BACKEND_ENVIRONMENT_VARIABLES.md`.
   - 14-point final backend audit, fix any confirmed critical/high issues, retest, commit, and push.
