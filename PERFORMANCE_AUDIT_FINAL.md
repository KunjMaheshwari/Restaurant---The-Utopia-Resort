# Final Performance Audit Report

**Date**: 2026-11-29  
**Scope**: Customer Frontend (`frontend/dist`), Admin Console (`admin/dist`), Backend API & MongoDB Queries

---

## 1. Production Bundle & Code-Splitting Analysis

Measured directly from `vite build` output:

### Customer Website (`frontend/dist` — built in `925ms`)
- **Route-level lazy loading (`React.lazy` + `Suspense`)** across all 11 secondary routes (`StayPage`, `DiningPage`, `ExperiencesPage`, `WeddingsPage`, `GalleryPage`, `ContactPage`, `ProfilePage`, `Cart`, `PlaceOrder`, `MyOrders`, `Verify`).
- **Vendor chunk splitting (`vite.config.js`)**:
  - `react-vendor`: `164.23 kB` (`53.63 kB` gzip)
  - `motion-vendor`: `138.39 kB` (`47.52 kB` gzip)
  - `ui-vendor`: `90.05 kB` (`33.72 kB` gzip)
  - App entry (`index`): `79.62 kB` (`25.46 kB` gzip)
  - Route chunks: `0.83 kB` – `12.76 kB` (`0.39 kB` – `4.51 kB` gzip)
  - CSS entry: `54.83 kB` (`10.43 kB` gzip)
- **Repository asset cleanup**: Removed 60 unused legacy template files (`AppDownload`, `ResortStory`, `RoomsShowcase`, 32 `food_*.png` files, unused social/store icons, and 20 Sept-2024 sample PNGs in `backend/uploads/`).

### Admin Console (`admin/dist` — built in `654ms`)
- JS bundle: `308.57 kB` (`96.98 kB` gzip)
- CSS bundle: `27.53 kB` (`5.50 kB` gzip)

---

## 2. Real Browser Paint & Layout Timings (Playwright Chromium `1440×900`)

Measured via `performance.getEntriesByType('navigation')` & `paint` in `frontend/e2e/utopia.spec.js`:
- **First Contentful Paint (FCP)**: `56 ms – 76 ms` (local production preview)
- **DOM Interactive**: `7 ms – 10 ms`
- **Load Event End**: `12 ms – 16 ms`
- **DOM Node Count on `/` (`1440×900`)**: `499` nodes (lean, zero layout thrashing)
- **Lighthouse CLI Status**: `lighthouse` binary is **not installed** in this environment (`command -v lighthouse` → not installed); per audit rules, no Lighthouse scores are fabricated.

---

## 3. Image, Font & Caching Optimizations
- Primary resort, pool, dining, banquet, and wedding photographs are served in modern **WebP** format from `frontend/public/assets/`.
- Secondary/below-the-fold images use native `loading="lazy"`.
- `frontend/vercel.json` and `admin/vercel.json` serve `/assets/*` with `Cache-Control: public, max-age=31536000, immutable`, and `backend/app.js` enables `compression()` gzip/deflate + `maxAge: '7d'` on `/images`.

---

## 4. Database Indexing & Query Efficiency (Zero N+1 Queries)
- **Admin Dashboard (`dashboardService.js`)**: Uses a single MongoDB `$facet` aggregation pipeline for order totals, revenue splits (`COD`, `UPI_QR`, `paidRevenue`), and top-5 popular items without loading order documents into memory.
- **Admin Customer Directory (`adminController.js`)**: Uses a single `$group` aggregation over `{ userId: { $in: userIds } }` to attach `orderCount` and `totalSpent` in `O(1)` queries (zero N+1 loops).
- **Verified MongoDB Indexes**:
  - `userModel`: `{ email: 1 }` unique, `{ createdAt: -1 }`, `{ role: 1, isActive: 1 }`
  - `otpChallengeModel`: `{ expiresAt: 1 }` TTL, `{ email: 1, createdAt: -1 }`, partial unique `uniq_active_otp_per_email`
  - `orderModel`: `{ userId: 1, date: -1 }`, `{ status: 1, date: -1 }`, `{ paymentMethod: 1, paymentStatus: 1, paymentSubmittedAt: -1 }`, partial unique `uniq_active_upi_utr`, `{ userId: 1, idempotencyKey: 1 }`
  - `reservationModel`, `stayInquiryModel`, `eventInquiryModel`, `contactModel`, `revokedTokenModel`: compound status/date indexes + partial unique duplicate-prevention indexes + TTL index on revoked JWTs.
