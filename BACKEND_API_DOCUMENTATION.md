# BACKEND API DOCUMENTATION — THE UTOPIA RESORT & RESTAURANT

**Base URL (Local)**: `http://localhost:4000`  
**OpenAPI Summary**: `GET /api/docs.json`  
**Authentication Headers**: `Authorization: Bearer <jwt>` or legacy `token: <jwt>`

## Standard Response Formats
- **Success**: `{ "success": true, "message?": "...", "data?": ..., "pagination?": { "page", "limit", "total", "totalPages" } }`
- **Error**: `{ "success": false, "code": "BAD_REQUEST|UNAUTHORIZED|FORBIDDEN|NOT_FOUND|CONFLICT|...", "message": "..." }`
- **Common HTTP Status Codes**: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`, `503`.

---

## 1. Health & Metadata
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public | Service liveness message |
| `GET` | `/api/health` | Public | Returns `{ success, status, database, uptimeSeconds, timestamp }` (`200` if MongoDB connected, `503` otherwise) |
| `GET` | `/api/docs.json` | Public | OpenAPI 3.0.3 endpoint summary |

---

## 2. Authentication & User Profile (`/api/user`)
| Method | Endpoint | Auth | Rate Limit | Request Body / Notes |
|---|---|---|---|---|
| `POST` | `/api/user/register` | Public | `authLimiter` | `{ name, email, password (min 8), phone? }` → `201 { token, refreshToken, user }`. Always assigns `customer` role; sends email verification link. |
| `POST` | `/api/user/login` | Public | `authLimiter` | `{ email, password }` → `200 { token, refreshToken, user }`. Blocks deactivated accounts (`403`). |
| `POST` | `/api/user/admin/login` | Public | `authLimiter` | `{ email, password }` → `200 { token, refreshToken, user }`. Admin role required (`403` for customers). |
| `POST` | `/api/user/refresh` | Public | `authLimiter` | `{ refreshToken }` → `200 { token, refreshToken, user }`. Rotates refresh token; old token is invalidated. |
| `POST` | `/api/user/logout` | User | — | `{ refreshToken? }` → Revokes current JWT `jti` immediately and removes supplied refresh token. |
| `POST` | `/api/user/logout-all` | User | — | Increments `tokenVersion` and clears all refresh tokens across devices. |
| `POST` | `/api/user/forgot-password` | Public | `authLimiter` | `{ email }` → Always returns generic `200` (prevents email enumeration). Dispatches time-limited reset link. |
| `POST` | `/api/user/reset-password` | Public | `authLimiter` | `{ token, password }` → Updates password, bumps `tokenVersion`, clears refresh tokens. |
| `POST` | `/api/user/verify-email` | Public | `authLimiter` | `{ token }` → Marks `emailVerified: true`. |
| `POST` | `/api/user/resend-verification` | User | `authLimiter` | Generates and dispatches a fresh verification token. |
| `GET` | `/api/user/me` | User | — | Returns sanitized current user profile. |
| `PATCH` | `/api/user/me` | User | — | `{ name?, phone?, address?: { street, city, state, zipcode, country } }` → Updates profile. |
| `POST` | `/api/user/change-password` | User | `authLimiter` | `{ currentPassword, newPassword }` → Rotates `tokenVersion` and returns new `{ token, refreshToken }`. |
| `GET` | `/api/user/history` | User | — | Returns unified `{ orders, reservations, stayInquiries, eventInquiries }`. |

---

## 3. Restaurant & Menu (`/api/food` and `/api/menu`)
Both `/api/food` (legacy frontend/admin compatibility) and `/api/menu` (RESTful) point to the same router.

| Method | Endpoint | Auth | Query / Body |
|---|---|---|---|
| `GET` | `/api/menu` / `/api/food/list` | Public | Query: `category`, `search`, `available` (`true`/`false`), `includeUnavailable` (`false`), `featured` (`true`), `vegetarian` (`true`/`false`), `minPrice`, `maxPrice`, `sort` (`price_asc`, `price_desc`, `newest`, `featured`), `page`, `limit`. |
| `GET` | `/api/menu/categories` | Public | Returns distinct categories with `{ name, count, availableCount, minPrice, maxPrice }`. |
| `GET` | `/api/menu/:id` | Public | Single dish details (`400` invalid ID, `404` missing). |
| `POST` | `/api/menu` / `/api/food/add` | Admin | Multipart (`image` file ≤ 5MB JPEG/PNG/WebP) or `imageUrl`, plus `{ name, description, category, price, available?, featured?, isVegetarian?, dietaryTags? }`. |
| `PUT` | `/api/menu/:id` / `/api/food/:id` | Admin | Partial update of dish fields and/or replacement image. |
| `DELETE` | `/api/menu/:id` / `POST /api/food/remove` | Admin | Deletes dish and cleans up uploaded local image. |

---

## 4. Cart (`/api/cart`)
| Method | Endpoint | Auth | Body / Behavior |
|---|---|---|---|
| `POST` | `/api/cart/get` | User | Returns `{ success, cartData }`. |
| `POST` | `/api/cart/add` | User | `{ itemId }` — Validates dish exists and `available !== false`; caps quantity at 50. |
| `POST` | `/api/cart/remove` | User | `{ itemId, removeAll? }` — Decrements or removes item. |
| `POST` | `/api/cart/clear` | User | Empties user cart. |
| `POST` | `/api/cart/validate` | User | Validates cart against live MongoDB menu and returns `{ valid, items, issues, pricing: { subtotal, taxRate, taxAmount, deliveryCharge, totalAmount } }`. |

---

## 5. Orders & Payments (`/api/order`)
Prices, taxes, delivery charges, and totals are **always computed server-side** from MongoDB `foodModel`.

| Method | Endpoint | Auth | Body / Behavior |
|---|---|---|---|
| `POST` | `/api/order/placecod` | User | `{ address, items: [{ _id, quantity }], idempotencyKey? }` → `201 { order }`. Clears cart, records item snapshots, sends confirmation email. |
| `POST` | `/api/order/place` | User | Same payload → Creates Stripe Checkout session (`503` if `STRIPE_SECRET_KEY` is unconfigured). |
| `POST` | `/api/order/verify` | User | `{ orderId, success, session_id }` → Verifies ownership + Stripe Checkout session `payment_status === 'paid'`. |
| `POST` | `/api/order/webhook` | Stripe Sig | Raw JSON body with `stripe-signature` header. Idempotently handles `checkout.session.completed` & `checkout.session.expired`. |
| `POST` | `/api/order/userorders` / `GET /api/order/my` | User | Paginated authenticated customer order history. |
| `GET` | `/api/order/:id` | Owner/Admin | Single order details including `statusHistory`. |
| `POST` | `/api/order/:id/cancel` | Owner/Admin | `{ reason? }` — Customer can cancel while `Food Processing`; Admin can cancel any non-`Delivered` order. |
| `GET` | `/api/order/list` | Admin | Query: `status`, `paymentMethod`, `search`, `startDate`, `endDate`, `page`, `limit`. |
| `POST` | `/api/order/status` / `PATCH /api/order/:id/status` | Admin | `{ orderId?, status, note? }` — Enforces valid lifecycle transitions, logs `statusHistory`, dispatches guest notification. |
| `GET` | `/api/order/analytics` | Admin | Query: `startDate?`, `endDate?` → Live order sales, counts, recent orders, and popular items. |

---

## 6. Table Reservations (`/api/reservations`)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/reservations` | Optional Auth | `inquiryLimiter`. Validates non-past ISO `date`, `time` slot, `guests` (1–30), prevents duplicate active booking (`409`), sends confirmation email. |
| `GET` | `/api/reservations/my` | User | Paginated customer reservation history. |
| `PATCH` | `/api/reservations/:id/cancel` | Owner/Admin | Cancels active reservation and notifies guest. |
| `GET` | `/api/reservations` | Admin | Query: `status`, `date`, `search`, `page`, `limit`. |
| `PATCH` | `/api/reservations/:id/status` | Admin | `{ status: 'pending'|'confirmed'|'rejected'|'cancelled'|'completed', adminNotes? }` — Notifies guest. |

---

## 7. Resort Stay & Accommodation (`/api/accommodation`)
> **ResAvenue Boundary**: Live inventory & instant room confirmation are handled externally on ResAvenue (`https://bookings.resavenue.com/resBooking/search?regCode=VGTT0420`). Internal stay inquiries are stored with `bookingType: "inquiry_only"` and `status: "pending"`.

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/accommodation/rooms` | Public | Lists all 5 verified room categories with amenities, capacity, and `bookingBoundary`. |
| `GET` | `/api/accommodation/rooms/:id` | Public | Single room category details (`suite-room`, `premier-room`, `cottage-family-room`, `deluxe-room`, `interconnected-room`). |
| `POST` | `/api/accommodation/inquiries` | Optional Auth | `inquiryLimiter`. Validates non-past `checkIn`, `checkOut > checkIn` (1–90 nights), valid room category, computes `nights`, sends email. |
| `GET` | `/api/accommodation/inquiries/my` | User | Paginated customer stay inquiry history. |
| `GET` | `/api/accommodation/inquiries` | Admin | Query: `status`, `roomCategory`, `search`, `page`, `limit`. |
| `PATCH` | `/api/accommodation/inquiries/:id/status` | Admin | `{ status: 'pending'|'contacted'|'confirmed'|'cancelled', adminNotes? }` — Notifies guest. |

---

## 8. Weddings & Events (`/api/events`)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/events/inquiries` | Optional Auth | `inquiryLimiter`. `{ name, email, phone, eventType, eventDate, guestCount (1-5000), venuePreference?, budgetRange?, requirements? }`. |
| `GET` | `/api/events/inquiries/my` | User | Paginated customer event inquiry history. |
| `GET` | `/api/events/inquiries` | Admin | Query: `status`, `eventType`, `search`, `page`, `limit`. |
| `PATCH` | `/api/events/inquiries/:id/status` | Admin | `{ status: 'new'|'contacted'|'confirmed'|'archived', adminNotes? }` — Notifies guest. |

---

## 9. Contact Desk (`/api/contact`)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `POST` | `/api/contact` | Optional Auth | `inquiryLimiter`. `{ name, email, phone?, subject, message, website? (honeypot) }`. Includes honeypot trap & 10-minute duplicate cooldown (`429`). |
| `GET` | `/api/contact` | Admin | Query: `status`, `search`, `page`, `limit`. |
| `PATCH` | `/api/contact/:id/status` | Admin | `{ status: 'new'|'in_progress'|'resolved'|'spam', adminNotes? }`. |

---

## 10. Gallery (`/api/gallery`)
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| `GET` | `/api/gallery` | Public | Query: `category`, `page`, `limit`. |
| `POST` | `/api/gallery` | Admin | `{ title, category, imageUrl, description?, sortOrder? }` (validates safe `imageUrl`). |
| `DELETE` | `/api/gallery/:id` | Admin | Deletes gallery entry (`404` if missing). |

---

## 11. Admin Dashboard & Customer Management (`/api/admin`)
All endpoints require `authMiddleware` + `adminAuth`.

| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/api/admin/dashboard` | Query: `startDate?`, `endDate?`. Returns real MongoDB-backed `revenue`, `orders`, `reservations`, `events`, `stayInquiries`, `contacts`, `customers`, and unified `recentActivity`. |
| `GET` | `/api/admin/customers` | Query: `search`, `role`, `isActive`, `page`, `limit`. Returns sanitized user directory enriched with `orderCount` and `totalSpent` via single aggregation. |
| `GET` | `/api/admin/customers/:id` | Detailed sanitized customer profile with orders, reservations, stay inquiries, and event inquiries. |
| `PATCH` | `/api/admin/customers/:id/status` | `{ isActive: boolean }` — Activates or deactivates user (revokes sessions immediately on deactivation; blocks self-deactivation). |
| `POST` | `/api/admin/users/admin` | `{ name, email, password }` — Creates a new verified administrator account. |
