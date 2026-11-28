# BACKEND INTEGRATION REPORT — FRONTEND & ADMIN CONTRACT VALIDATION

**Date**: November 2026  
**Scope**: End-to-end API contract audit across `frontend/src/` and `admin/src/` against `backend/routes/` and `backend/controllers/`.

---

## 1. Customer Frontend (`frontend/src/`) Contract Matrix

| Client File | Method & Path | Auth Header | Payload / Response Compatibility | Status |
|---|---|---|---|---|
| `StoreContext.jsx` | `GET /api/food/list` | None | Expects `{ success, data: [...] }`; backend returns `data` + `pagination` (default limit 100). | ✅ Compatible |
| `StoreContext.jsx` | `POST /api/cart/{get,add,remove,clear}` | `token` | Expects `{ success, cartData }`; `auth.js` accepts `token` header. | ✅ Compatible |
| `StoreContext.jsx` | `POST /api/user/logout` | `token` | **Fixed in Phase 2**: Now revokes JWT `jti` server-side on sign-out. | ✅ Fixed & Verified |
| `LoginPopup.jsx` | `POST /api/user/login`, `POST /api/user/register` | None | Expects `{ success, token, user }`; backend also returns `refreshToken` (additive, backward compatible). | ✅ Compatible |
| `ProfilePage.jsx` | `GET /api/user/me` | `token` | Expects `{ success, user }`. | ✅ Compatible |
| `PlaceOrder.jsx` | `POST /api/order/place`, `POST /api/order/placecod` | `token` | Sends `{ address, items: [{ _id, quantity }], idempotencyKey }`. Expects `{ success, session_url }` / `{ success, order }`. | ✅ Compatible |
| `Verify.jsx` | `POST /api/order/verify` | `token` | Sends `{ success, orderId, session_id }`. Expects `{ success, message }`. | ✅ Compatible |
| `MyOrders.jsx` | `POST /api/order/userorders` | `token` | Expects `{ success, data: [...] }`. | ✅ Compatible |
| `BookingInquiryForm.jsx` | `POST /api/reservations` | Optional | Sends `{ name, phone, email, date, time, guests, specialRequests }`. Handles `409` duplicate error toast cleanly via `error.response.data.message`. | ✅ Compatible |
| `StayPage.jsx` | `POST /api/accommodation/inquiries` | Optional | Sends `{ guestName, email, phone, roomCategory, checkIn, checkOut, adults, children, specialRequests }`. Handles `409` duplicate error toast cleanly. | ✅ Compatible |
| `WeddingEvents.jsx` | `POST /api/events/inquiries` | Optional | Sends `{ name, email, phone, eventType, eventDate, guestCount, requirements }`. Optional `venuePreference`/`budgetRange` supported. | ✅ Compatible |
| `ContactPage.jsx` | `POST /api/events/inquiries` | Optional | Continues to work cleanly; dedicated `POST /api/contact` is also available for future migration. | ✅ Compatible |

---

## 2. Admin Console (`admin/src/`) Contract Matrix

| Client File | Method & Path | Auth Header | Payload / Response Compatibility | Status |
|---|---|---|---|---|
| `AdminAuthContext.jsx` | `POST /api/user/admin/login`, `GET /api/user/me` | `Authorization: Bearer` + `token` | Expects `{ success, token, user: { role: 'admin' } }`. | ✅ Compatible |
| `AdminAuthContext.jsx` | `POST /api/user/logout` | `Authorization: Bearer` + `token` | **Fixed in Phase 2**: Now revokes admin JWT server-side on sign-out. | ✅ Fixed & Verified |
| `Dashboard.jsx` | `GET /api/order/analytics` | Admin | Expects `{ totalOrders, todaysOrders, pendingOrders, completedOrders, totalSales, recentOrders, popularItems }`. Unified `GET /api/admin/dashboard` also available. | ✅ Compatible |
| `Orders.jsx` | `GET /api/order/list`, `POST /api/order/status` | Admin | Uses `page`, `limit: 15`, `status`, `search`, `startDate`; reads `pagination`; displays backend error toast on invalid transitions/409 conflicts. | ✅ Compatible |
| `Add.jsx` & `List.jsx` | `POST /api/food/add`, `GET /api/food/list`, `PUT /api/food/:id`, `POST /api/food/remove` | Admin | Multipart `FormData` image uploads validated by magic bytes; JSON updates (`toggleAvailability`) work seamlessly. | ✅ Compatible |
| `Reservations.jsx` | `GET /api/reservations`, `PATCH /api/reservations/:id/status` | Admin | Reads `{ success, data }`; `pending`/`confirmed`/`cancelled` all supported (`rejected`/`completed` also supported on backend). | ✅ Compatible |
| `StayInquiries.jsx` | `GET /api/accommodation/inquiries`, `PATCH /api/accommodation/inquiries/:id/status` | Admin | Reads `{ success, data }`; all 4 statuses match exactly. | ✅ Compatible |
| `Events.jsx` | `GET /api/events/inquiries`, `PATCH /api/events/inquiries/:id/status` | Admin | Reads `{ success, data }`; all 4 statuses match exactly. | ✅ Compatible |
| `Customers.jsx` | `GET /api/admin/customers` | Admin | Reads `{ success, data }`; password hashes excluded; enriched with `orderCount` & `totalSpent`. | ✅ Compatible |

---

## 3. Remaining Non-Blocking Integration Enhancements (Low / Informational)
1. **Token Refresh Interceptor (Low)**: Both SPAs currently rely on 7-day access tokens (`JWT_EXPIRES_IN=7d`) and clear session on `401`. The backend `POST /api/user/refresh` rotation endpoint is implemented and tested, ready for SPAs to adopt automatic silent refresh when desired.
2. **Unified Admin Dashboard & Contact Desk UI (Informational)**: Backend now provides `GET /api/admin/dashboard` and `/api/contact`; existing admin views remain 100% compatible with `/api/order/analytics` and `/api/events/inquiries`.
