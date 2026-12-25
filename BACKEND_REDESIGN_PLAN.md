# Backend Redesign Plan — The Utopia Resort & Restaurant

## 1. Architectural Approach: Modular Monolith
Rather than introducing unnecessary microservices, the backend evolves into a clean modular monolith that **preserves 100% backward compatibility** with existing API routes while placing new and redesigned domain features under `backend/src/modules/`.

```text
backend/
  app.js                        # Express composition, middleware, routes, /api/health, /api/ready
  server.js                     # Env validation, DB connect, optional env-admin provisioning, graceful shutdown
  config/                       # db.js, env.js, prototypeConfig.js
  middleware/                   # auth.js, adminAuth.js, optionalAuth.js, rateLimit.js, sanitize.js, upload.js, errorHandler.js
  models/                       # Existing Mongoose models (preserved + extended safely)
  controllers/                  # Existing controllers (enhanced for Food Orders, Admin Login, Analytics)
  routes/                       # Existing route mounts
  services/                     # authService.js, otpService.js, emailService.js, notificationService.js, orderService.js, dashboardService.js
  utils/                        # AppError.js, logger.js, pagination.js, validators.js
  src/
    modules/
      roomBookings/
        roomBooking.model.js        # Room, RoomAvailability, RoomBooking, RoomBookingGuest, RoomBookingStatusHistory
        roomBooking.validation.js   # Shared validation & status transition matrix
        roomBooking.service.js      # Atomic availability checks, conflict prevention, refs, pricing, stats, CSV
        roomBooking.controller.js   # Thin HTTP handlers
        roomBooking.routes.js       # Mounted at /api/room-bookings
    utils/
      csv.js                    # RFC-4180 CSV serializer with formula-injection neutralization
      reference.js              # Collision-resistant human-readable reference generator (UTP-RM-*, UTP-FD-*)
      adminProvision.js         # Idempotent startup provisioning from ADMIN_USERNAME + ADMIN_PASSWORD_HASH
```

## 2. Key Redesign Decisions
1. **Non-destructive evolution**: Existing `/api/user/*`, `/api/order/*`, `/api/food/*`, `/api/menu/*`, `/api/accommodation/*`, `/api/reservations/*`, `/api/events/*`, `/api/contact/*`, `/api/admin/*` endpoints keep working identically for legacy clients and tests.
2. **Strict Room Booking vs Stay Inquiry**: Legacy `/api/accommodation/inquiries` remains available, while `/api/room-bookings/*` provides the complete workflow with atomic availability checking, booking references, guest records, status history, payment verification, CSV export, and real MongoDB stats.
3. **Revenue Integrity**: Single source of truth in `dashboardService.js` and `orderController.js` ensuring `totalCollectedRevenue` ONLY sums verified/paid non-cancelled orders (and verified room booking payments separately).
4. **Canonical + Legacy Food Order Statuses**: Support new lifecycle (`Pending`, `Confirmed`, `Preparing`, `Ready`, `Out for Delivery`, `Delivered`, `Cancelled`) alongside existing values (`Food Processing`, `Out for delivery`) so existing documents remain valid without destructive migration.
5. **Unified Transactional Notifications**: `notificationService.js` prioritizes Resend (when `PROTOTYPE_MODE=false` and `RESEND_API_KEY` + `RESEND_FROM_EMAIL` are configured), falls back to SMTP if configured, or safely records preview/mock events without blocking business transactions or leaking sensitive data.
