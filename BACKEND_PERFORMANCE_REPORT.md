# BACKEND PERFORMANCE REPORT — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026

---

## 1. Query & Aggregation Efficiency
- **Admin Dashboard (`GET /api/admin/dashboard`)**: Refactored in Phase 3 to use a single MongoDB `$facet` aggregation pipeline on `orders` (computing revenue breakdown, status counts, today's metrics, and top-5 popular items in DB rather than loading all orders into Node.js RAM), executed in parallel via `Promise.all` with grouped counts for reservations, stays, events, contacts, and customers.
- **Admin Customer Directory (`GET /api/admin/customers`)**: Zero N+1 queries — uses `.lean()` plus a single `$match` + `$group` aggregation over `orders` for the current page of `userIds`.
- **Pagination Coverage**: All collection endpoints (`/api/menu`, `/api/order/list`, `/api/order/my`, `/api/reservations`, `/api/reservations/my`, `/api/accommodation/inquiries`, `/api/accommodation/inquiries/my`, `/api/events/inquiries`, `/api/events/inquiries/my`, `/api/contact`, `/api/gallery`, `/api/admin/customers`) enforce bounded pagination (`maxLimit: 100–200`).
- **Remaining Legacy Endpoint (`GET /api/order/analytics`)**: Currently projects minimal fields (`amount status date payment paymentStatus paymentMethod items`); adequate for initial resort traffic, and can be migrated to the same `$facet` pipeline if order volume exceeds 50,000 rows.

## 2. MongoDB Index Audit
| Collection | Indexes | Purpose |
|---|---|---|
| `users` | `email` (unique), `role`, `isActive`, `createdAt`, `{ role: 1, isActive: 1 }` | Login lookup, RBAC checks, admin directory filtering |
| `revokedTokens` | `jti` (unique), `userId`, `expiresAt` (TTL `expireAfterSeconds: 0`) | O(1) logout check with automatic expiry cleanup |
| `foods` | `{ category: 1, available: 1 }`, `{ available: 1, featured: -1 }`, `price`, `isVegetarian`, text `{ name, description }` | Menu filtering, sorting, search |
| `orders` | `{ userId: 1, date: -1 }`, `{ status: 1, date: -1 }`, `{ userId: 1, idempotencyKey: 1 }` (unique sparse), `paymentStatus`, `stripeSessionId` (sparse) | Customer history, admin filtering, idempotent checkout |
| `reservations` | `uniq_active_reservation_slot` (partial unique), `{ date: 1, status: 1 }`, `userId`, `createdAt` | Concurrency-safe booking & admin date filtering |
| `stayInquiries` | `uniq_pending_stay_inquiry` (partial unique), `{ roomCategory: 1, status: 1 }`, `userId`, `createdAt` | Concurrency-safe inquiry dedup & admin filtering |
| `eventInquiries` | `{ eventDate: 1, status: 1 }`, `userId`, `createdAt` | Admin filtering & customer history |
| `contacts` | `{ email: 1, createdAt: -1 }`, `status`, `createdAt` | Duplicate cooldown check & admin inbox |

## 3. Resource Limits & Scalability Notes
- **Request Payload Limit**: `express.json({ limit: '1mb' })`, `express.urlencoded({ limit: '1mb' })`.
- **File Upload Limit**: Multer enforces `5MB` max per file, `files: 1`, and binary magic-byte inspection reads only the first 12 bytes (`fs.readSync`).
- **Response Compression**: `compression()` middleware enabled globally.
- **Connection Pooling**: Mongoose configured with `maxPoolSize: 20` and `serverSelectionTimeoutMS: 10000`.
- **Rate Limiter Scaling**: `express-rate-limit` uses in-memory storage (optimal for single-instance Render starter plan). If horizontally scaled across multiple instances, configure `rate-limit-redis`.
- **Logging Overhead**: Structured JSON logger (`utils/logger.js`) suppresses output in `NODE_ENV=test` and redacts sensitive fields with bounded recursion depth (`depth <= 4`).
