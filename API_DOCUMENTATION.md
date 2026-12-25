# API Documentation — The Utopia Resort & Restaurant

Full machine-readable OpenAPI summary is served live at `GET /api/docs.json`.

## Health & Readiness
- `GET /api/health` — service + MongoDB connection state + `prototypeMode`.
- `GET /api/ready` — readiness probe performing MongoDB `ping`.
- `GET /api/config/mode` — public prototype/booking/payment boundary metadata.

## Auth & Email OTP (`/api/user`)
- `POST /api/user/request-otp` — rate-limited 6-digit OTP request (anti-enumeration).
- `POST /api/user/verify-otp` — atomic single-use OTP verification, creates/preserves customer account, issues access + refresh JWTs.
- `POST /api/user/admin/login` — admin-only login accepting `username` or `email` + `password` with 5-attempt lockout. Never returns `username` or `password`.
- `POST /api/user/register`, `POST /api/user/login`, `POST /api/user/refresh`, `POST /api/user/logout`, `POST /api/user/logout-all`.
- `GET /api/user/profile`, `GET /api/user/me`, `PATCH /api/user/me`, `GET /api/user/history` (now includes `roomBookings`), `GET /api/user/orders`, `GET /api/user/orders/:id`.

## Room Bookings (`/api/room-bookings`)
- `GET /api/room-bookings/rooms` — 5 verified room categories from MongoDB.
- `GET /api/room-bookings/availability` — checks `RoomAvailability` or returns `booking_request` mode.
- `POST /api/room-bookings` — auth required; creates `Pending` booking request with `UTP-RM-...` reference.
- `GET /api/room-bookings/my` — authenticated customer's bookings.
- `GET /api/room-bookings/:id` — owner or admin details + guests + status history.
- `POST /api/room-bookings/:id/cancel` — owner or admin cancellation (releases inventory).
- `GET /api/room-bookings/admin/all` — admin paginated search/filter listing.
- `GET /api/room-bookings/admin/stats` — admin live MongoDB KPIs.
- `GET /api/room-bookings/admin/export` — admin formula-safe CSV export.
- `PUT /api/room-bookings/admin/availability` — admin per-date room inventory configuration.
- `PATCH /api/room-bookings/:id/status` — admin status lifecycle transition + notification.
- `PATCH /api/room-bookings/:id/payment` — admin payment verification/rejection/refund + notification.
- `POST /api/room-bookings/:id/notes` — admin internal note + audit history entry.

## Food Orders (`/api/order`)
- `POST /api/order/placecod`, `POST /api/order/placeupi`, `POST /api/order/:id/upi-payment`, `POST /api/order/:id/cancel`, `GET /api/order/my`, `GET /api/order/:id`.
- `GET /api/order/list` (supports `search`, `status`, `paymentMethod`, `paymentStatus`, `startDate`, `endDate`, pagination).
- `GET /api/order/export` — admin formula-safe CSV export.
- `GET /api/order/analytics` — strict collected vs pending revenue metrics.
- `POST /api/order/:id/notes` — admin internal note + history entry.
- `GET /api/order/upi/pending`, `PATCH /api/order/:id/upi/verify`, `PATCH /api/order/:id/upi/reject`.
- `POST /api/order/status`, `PATCH /api/order/:id/status`.
