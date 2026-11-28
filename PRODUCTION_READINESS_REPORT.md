# PRODUCTION READINESS REPORT — THE UTOPIA RESORT & RESTAURANT

**Overall Status:** **READY FOR STAGING / PRODUCTION DEPLOYMENT** (subject to production environment secrets listed below).

| Area | Status | Notes |
| --- | --- | --- |
| Visual QA (5 Viewports × 10 Routes + Admin) | **PASS** | 0 overflow, 0 broken images, 0 page errors, complete resort building prominent |
| Customer E2E Workflow (Live Express + MongoDB) | **PASS** | Stay inquiry, Dining search/cart/auth/COD order, MyOrders, Table reservation, Wedding inquiry, Contact inquiry, Gallery lightbox |
| Admin E2E Workflow (Live Express + MongoDB) | **PASS** | RBAC login, live Dashboard (`₹690`), Orders, Table Reservations, Weddings & Events, Stay Inquiries, Customers |
| Unit & API Integration Tests | **PASS** | Backend 13/13, Frontend 5/5, Admin 2/2 |
| Production Builds & Code Splitting | **PASS** | Frontend main entry reduced from `437 KB` to `90.52 KB` (`33.87 KB` gzip) |
| ResAvenue External Booking Boundary | **PASS** | Verified `regCode=VGTT0420` link; internal stay inquiries clearly labeled pending confirmation |
| Live Stripe Card Payments | **BLOCKED (Env)** | Requires `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in production environment |
| Live SMTP Email Delivery | **BLOCKED (Env)** | `notificationService.js` logs safely until `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are configured |

### Pre-Launch Checklist for Production Operator
1. Set production `MONGODB_URI`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `FRONTEND_URL`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET` in backend hosting.
2. Rotate any historical credentials previously present in git history.
3. Run `npm run seed:admin` once with strong `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
4. Verify `GET https://<api-domain>/api/health` returns `200 OK`.
