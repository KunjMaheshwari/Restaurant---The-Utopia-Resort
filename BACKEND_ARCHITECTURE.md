# BACKEND ARCHITECTURE — THE UTOPIA RESORT & RESTAURANT

## 1. Layered Application Structure

```text
backend/
├── server.js               # Startup lifecycle, env validation, MongoDB retry, SIGTERM/SIGINT graceful shutdown
├── app.js                  # Express factory (createApp), security middleware, Stripe raw webhook, route mounting
├── config/
│   ├── db.js               # Mongoose connection with exponential retry & connection pool (maxPoolSize: 20)
│   └── env.js              # Environment validation, CORS allowlist, pricing/tax/JWT config helpers
├── middleware/
│   ├── auth.js             # JWT verification + revoked jti check + tokenVersion + isActive enforcement
│   ├── optionalAuth.js     # Non-blocking JWT attach for public inquiry endpoints
│   ├── adminAuth.js        # DB-verified RBAC admin enforcement
│   ├── sanitize.js         # Recursive NoSQL ($ / .) & prototype pollution (__proto__) sanitizer
│   ├── rateLimit.js        # Tiered rate limits (apiLimiter, authLimiter, inquiryLimiter)
│   ├── upload.js           # Multer disk upload (5MB max, JPEG/PNG/WebP whitelist, UUID filenames)
│   └── errorHandler.js     # Centralized operational & Mongoose/JWT/JSON error normalizer
├── models/
│   ├── userModel.js        # Customers & admins, hashed refresh tokens, reset/verification token hashes, tokenVersion
│   ├── revokedTokenModel.js# TTL-indexed revoked JWT jti blacklist
│   ├── foodModel.js        # Pure Veg menu catalog with dietaryTags, featured/available flags, text & compound indexes
│   ├── orderModel.js       # Server-priced orders with item snapshots, tax/delivery breakdown, statusHistory, idempotencyKey
│   ├── reservationModel.js # Table reservations with duplicate-slot compound index
│   ├── stayInquiryModel.js # Pending stay inquiries explicitly marked bookingType: "inquiry_only"
│   ├── eventInquiryModel.js# Wedding & corporate event inquiries with venuePreference & budgetRange
│   ├── contactModel.js     # Contact desk messages with spam status lifecycle
│   └── galleryModel.js     # Published resort photography metadata
├── services/
│   ├── authService.js      # Password hashing (bcrypt), JWT/refresh token rotation, reset/verify token hashing (SHA-256)
│   ├── orderService.js     # Authoritative DB pricing, tax calculation, status transition rules, Stripe webhook processor
│   ├── dashboardService.js # Aggregated resort & restaurant operational metrics with date-range filtering
│   └── notificationService.js # Branded Nodemailer SMTP emails with safe mock-log fallback when SMTP is unset
├── controllers/            # Thin HTTP orchestration delegating business rules to services/models
├── routes/                 # Express routers with route-level auth, RBAC, upload, and rate-limit middleware
├── utils/                  # AppError, structured JSON logger with secret redaction, pagination, date/URL validators
└── scripts/                # CLI seedAdmin.js and startTestServer.js
```

## 2. Database Indexing Strategy
- **`users`**: unique `email`, `role`, `isActive`, `createdAt`, `{ role: 1, isActive: 1 }`.
- **`revokedTokens`**: unique `jti`, `userId`, TTL index on `expiresAt` (`expireAfterSeconds: 0`).
- **`foods`**: `{ category: 1, available: 1 }`, `{ available: 1, featured: -1 }`, `{ price: 1 }`, `isVegetarian`, text index on `{ name, description }`.
- **`orders`**: `{ userId: 1, date: -1 }`, `{ status: 1, date: -1 }`, unique sparse `{ userId: 1, idempotencyKey: 1 }`, `paymentStatus`, `stripeSessionId` (sparse).
- **`reservations`**: `{ email: 1, date: 1, time: 1, status: 1 }` (duplicate check), `{ date: 1, status: 1 }`, `userId`, `createdAt`.
- **`stayInquiries`**: `{ roomCategory: 1, status: 1 }`, `userId`, `email`, `createdAt`.
- **`eventInquiries`**: `{ eventDate: 1, status: 1 }`, `userId`, `email`, `createdAt`.
- **`contacts`**: `{ email: 1, createdAt: -1 }` (cooldown check), `status`, `createdAt`.

## 3. Security Architecture
1. **Authentication & Session Revocation**: Short-to-medium lived JWTs with unique `jti` and `tokenVersion` (`tv`), opaque SHA-256 hashed refresh tokens rotated on use, immediate `jti` revocation on `/logout`, global revocation on `/logout-all`, password reset, and account deactivation.
2. **RBAC**: `adminAuth` validates both JWT claim and live MongoDB `user.role === 'admin' && user.isActive !== false`. Registration hardcodes `role: 'customer'`.
3. **Input & Injection Defense**: Global `sanitizeRequest` strips `$`, `.`, `__proto__`, `constructor`, and `prototype` keys across `req.body`, `req.query`, and `req.params`. Safe image URL validation blocks `javascript:` and `data:` URIs.
4. **Payment Integrity**: Server-side calculation of item prices, GST tax, and delivery fee from MongoDB; idempotency keys; signed Stripe webhooks (`express.raw` mounted before `express.json()`); Stripe Checkout session verification before marking paid.
5. **Transport & HTTP Hardening**: `helmet`, strict CORS allowlist (returning `403` for disallowed origins), `x-powered-by` disabled, 1MB body limit, tiered `express-rate-limit`, `X-Request-Id` correlation headers, and sanitized production error responses.

## 4. External Integration Boundaries
- **ResAvenue**: Live room inventory and instant bookings remain on ResAvenue; `/api/accommodation/*` explicitly exposes `bookingBoundary` metadata and persists inquiries as `bookingType: "inquiry_only"`.
- **Stripe**: Optional; when `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` are absent, card checkout & webhook endpoints fail cleanly with `503` while COD continues uninterrupted.
- **SMTP (Nodemailer)**: Optional; when `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are absent, `notificationService` logs structured `mock-log` payloads without crashing requests.
