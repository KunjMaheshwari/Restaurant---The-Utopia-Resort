# PRODUCTION SMOKE TEST REPORT — THE UTOPIA RESORT

**Probe Date:** November 28, 2026

## 1. Live Production URL Checks Executed
- `GET https://the-utopia-resort-restaurant.vercel.app/` → **HTTP/2 200 OK** (HTTPS active, HSTS `max-age=63072000; includeSubDomains; preload`).
- `GET https://the-utopia-resort-restaurant.vercel.app/stay` (prior to `frontend/vercel.json` push) → **HTTP/2 404 NOT_FOUND**.
  - **Root Cause**: Missing SPA rewrite configuration on Vercel.
  - **Fix Committed**: Added `frontend/vercel.json` and `admin/vercel.json` with `/(.*) -> /index.html` rewrites so Vercel's next auto-deploy resolves all direct SPA routes cleanly.

## 2. Isolated Full-Stack Staging Smoke Test (Playwright + Live Express + MongoDB Memory Server)
- Customer flows (Homepage, Stay inquiry, Dining search/cart/auth/COD checkout, MyOrders `₹690`, Table reservation, Wedding inquiry, Contact inquiry, Gallery lightbox, 5 viewports): **PASS**
- Admin flows (RBAC login, Dashboard live metrics, Orders, Reservations, Weddings & Events, Stay Inquiries, Customers): **PASS**

## 3. Pending Live Production Smoke Tests (Blocked Until Backend/Admin Cloud Provisioning)
- Live Render `/api/health` check: **BLOCKED** (Render web service not yet provisioned by owner).
- Live Admin Vercel URL check: **BLOCKED** (separate Admin Vercel project not yet created by owner).
