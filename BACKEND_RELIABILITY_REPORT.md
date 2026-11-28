# BACKEND RELIABILITY REPORT — THE UTOPIA RESORT & RESTAURANT

**Phase**: Phase 2 — Backend Reliability, Integration Validation & Hardening  
**Date**: November 2026  
**Status**: Code-level reliability hardened and verified via isolated in-memory MongoDB tests (`43/43` backend tests passing). Live production readiness remains pending external infrastructure provisioning (MongoDB Atlas, Render, SMTP, Stripe) and live post-deploy smoke testing.

---

## 1. Concurrency & Data Integrity Findings (Resolved)

| ID | Severity | Finding | Resolution & Verification |
|---|---|---|---|
| REL-01 | **High** | **Simultaneous Table Reservation Race Condition**: Check-then-insert (`findOne` → `save`) allowed concurrent identical requests to create duplicate active reservations. | Added MongoDB partial unique index `uniq_active_reservation_slot` on `{ email, date, time }` where `status ∈ ['pending', 'confirmed']` and handled `E11000` as `409 Conflict`. Verified with 5 concurrent requests (1×`201`, 4×`409`) while different guests can still book the same slot. |
| REL-02 | **High** | **Duplicate Pending Stay Inquiry Race**: Double-click or simultaneous stay inquiry submissions created duplicate pending inquiries. | Added MongoDB partial unique index `uniq_pending_stay_inquiry` on `{ email, roomCategory, checkIn, checkOut }` where `status: 'pending'` and handled `E11000` as `409 Conflict`. Verified with 4 concurrent requests (1×`201`, 3×`409`). |
| REL-03 | **High** | **Concurrent Order Idempotency Collision**: Simultaneous order requests with the same `idempotencyKey` collided on `{ userId, idempotencyKey }` and returned an unhandled `409` instead of the existing order. | Caught `E11000` in `placeOrder` and `placeOrderCod`, re-fetched the existing order by `{ userId, idempotencyKey }`, and returned `200`. Verified with 4 concurrent COD requests (strictly 1 DB record). |
| REL-04 | **High** | **Non-Atomic Order Status & Cancellation Races**: Read-modify-save in `updateStatus` and `cancelOrder` allowed concurrent admin dispatch and customer cancellation to overwrite each other. | Converted both handlers to atomic conditional `findOneAndUpdate` guards (`status: previousStatus` / `status: { $in: allowedStatuses }`), returning `409 Conflict` on stale concurrent transitions. Verified under concurrent dispatch vs cancel race. |
| REL-05 | **High** | **Concurrent Refresh Token Replay Race**: Non-atomic read-filter-save allowed two simultaneous `/api/user/refresh` calls with the same token to both succeed. | Replaced with atomic `findOneAndUpdate` using `$pull` on `{ tokenHash, expiresAt: { $gt: now } }`. Verified with 4 concurrent requests (strictly 1×`200`, 3×`401`). |

---

## 2. Order, Payment & Refund Boundaries
- **Server-Side Pricing & Tax**: Item prices, `TAX_RATE_PERCENT` (default `0%`, configurable up to `50%`), and `DELIVERY_CHARGE_INR` are always calculated from live MongoDB `foodModel` records. Client-submitted prices/totals are ignored.
- **Stripe Webhook Deduplication**: `processStripeWebhookEvent` uses atomic `findOneAndUpdate({ _id: orderId, paymentStatus: { $ne: 'paid' } }, ...)`. Concurrent duplicate `checkout.session.completed` deliveries transition state and dispatch the payment receipt email **strictly once** (verified with 3 concurrent webhook calls).
- **Refund Boundary (Documented — Not Implemented)**: Automated Stripe refunds (`stripe.refunds.create`) are **not implemented**. Cancelling a paid Stripe order marks `status: 'Cancelled'` while preserving `payment: true` and `paymentStatus: 'paid'` so staff can issue and reconcile refunds manually in the Stripe Dashboard. Do not represent automated refunds as supported.

---

## 3. Reservation & Stay Reliability (ResAvenue Boundary)
- Past reservation dates and invalid time slots are rejected (`400`); guest count is enforced between `1` and `30`.
- Stay inquiries reject past `checkIn` dates, require `checkOut > checkIn` (`1–90` nights), compute `nights`, and persist `bookingType: 'inquiry_only'` alongside `bookingBoundary.liveInventoryProvider: 'ResAvenue'`. Internal inquiries are never represented as confirmed room inventory.

---

## 4. Notification Reliability
| ID | Severity | Finding | Resolution |
|---|---|---|---|
| REL-06 | **High** | **Unvalidated Recipients, No Retry & Unredacted Logs**: `dispatchNotification` lacked email validation, had no transient SMTP retry, and logged raw payloads/recipients in `mock-log`. | Added `validator.isEmail` pre-check (skips safely), bounded exponential-backoff retry (up to 2 retries on SMTP errors), non-throwing error boundary so email failures never corrupt orders/inquiries, and masked recipient logging with token fields stripped. |

---

## 5. Database, Performance & Infrastructure Readiness
- **Indexes**: Verified compound and partial unique indexes across all 9 collections (`users`, `revokedTokens` TTL, `foods`, `orders`, `reservations`, `stayInquiries`, `eventInquiries`, `contacts`, `galleries`). No redundant indexes added.
- **Query Patterns**: Zero N+1 queries; `/api/admin/customers` uses a single `$group` aggregation for order counts/spend; `/api/admin/dashboard` runs parallel `.lean()` and aggregation queries; all collection endpoints support pagination.
- **Connection Resilience & Shutdown**: `connectDB` retries up to 5 times with backoff (`maxPoolSize: 20`); `server.js` handles `SIGTERM`/`SIGINT` with a 10s forced-exit failsafe.
- **File Uploads & Ephemeral Disk (Medium — Infrastructure Trade-off)**:
  - Upload validation now enforces 5MB max, MIME allowlist, **binary magic-byte verification** (JPEG/PNG/WebP), and `X-Content-Type-Options: nosniff` on `/images`.
  - **Render Limitation**: Local `backend/uploads/` is ephemeral on Render free/starter instances and resets on redeploy/restart. **Recommendation**: Attach a Render Persistent Disk (paid add-on) or migrate image uploads to S3/Cloudinary/R2 before relying on admin file uploads in production; external HTTPS `imageUrl` entries are unaffected.
- **In-Memory Rate Limiter (Low — Multi-Instance Trade-off)**:
  - `express-rate-limit` uses in-memory storage, which is accurate for single-instance Render deployments. If scaled to >1 instance, add a shared Redis store (`rate-limit-redis`).
