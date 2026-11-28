# API CONTRACT — THE UTOPIA RESORT BACKEND

All endpoints return JSON `{ success: boolean, message?: string, data?: any }` and enforce proper HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`).

---

## 1. Authentication & Users (`/api/user`, `/api/admin`)
- `POST /api/user/register` — Public (rate-limited). Body: `{ name, email, password }`. Returns `{ success, token, user }`.
- `POST /api/user/login` — Public (rate-limited). Body: `{ email, password }`. Returns `{ success, token, user }`.
- `POST /api/user/admin/login` — Public (rate-limited). Enforces `user.role === 'admin'`. Returns `{ success, token, user }`.
- `GET /api/user/me` — Auth required (`Authorization: Bearer <token>` or `token`). Returns `{ success, user }`.
- `GET /api/admin/customers` — Admin only. Returns registered customer directory (excluding password hashes).

## 2. Restaurant Menu (`/api/food` & `/api/menu` alias)
- `GET /api/food/list` | `GET /api/menu` — Public. Query: `category`, `search`, `sort`, `includeUnavailable`.
- `GET /api/menu/:id` — Public. Single dish lookup.
- `POST /api/food/add` | `POST /api/menu` — Admin only (multipart image upload).
- `PUT /api/food/:id` | `PUT /api/menu/:id` — Admin only (update fields/availability/featured/image).
- `POST /api/food/remove` | `DELETE /api/menu/:id` — Admin only.

## 3. Cart (`/api/cart`)
- `POST /api/cart/get`, `POST /api/cart/add`, `POST /api/cart/remove`, `POST /api/cart/clear` — Customer auth required.

## 4. Orders & Payments (`/api/order`)
- `POST /api/order/place` — Auth required. Server-side price computation + Stripe Checkout session.
- `POST /api/order/placecod` — Auth required. Server-side price computation + idempotency key.
- `POST /api/order/verify` — Auth required (owner/admin). Live Stripe session verification.
- `POST /api/order/webhook` — Signed Stripe webhook (`stripe-signature`).
- `POST /api/order/userorders` — Auth required. Customer's order history.
- `GET /api/order/list` — Admin only. Supports `search`, `status`, `startDate`, `endDate`, `page`, `limit`.
- `POST /api/order/status` — Admin only. Updates fulfillment status.
- `GET /api/order/analytics` — Admin only. Live MongoDB order & revenue metrics.

## 5. Table Reservations (`/api/reservations`)
- `POST /api/reservations` — Public (rate-limited). Stores inquiry with `status: 'pending'`.
- `GET /api/reservations` — Admin only.
- `PATCH /api/reservations/:id/status` — Admin only (`pending` | `confirmed` | `cancelled`).

## 6. Weddings, Events & Contact Inquiries (`/api/events`)
- `POST /api/events/inquiries` — Public (rate-limited). Body: `{ name, email, phone, eventType, eventDate, guestCount, requirements }`.
- `GET /api/events/inquiries` — Admin only.
- `PATCH /api/events/inquiries/:id/status` — Admin only (`new` | `contacted` | `confirmed` | `archived`).

## 7. Accommodation & Stay Inquiries (`/api/accommodation`)
- `GET /api/accommodation/rooms` — Public. Returns verified room categories & amenities.
- `POST /api/accommodation/inquiries` — Public (rate-limited). Stores stay inquiry (`status: 'pending'`).
- `GET /api/accommodation/inquiries` — Admin only.
- `PATCH /api/accommodation/inquiries/:id/status` — Admin only (`pending` | `contacted` | `confirmed` | `cancelled`).

## 8. Gallery & Health (`/api/gallery`, `/api/health`)
- `GET /api/gallery` — Public. Published resort gallery records.
- `GET /api/health` — Public. Live server & MongoDB status.
