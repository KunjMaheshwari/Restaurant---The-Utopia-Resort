# Supabase Final Cutover Plan — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Status:** Planning Complete — **NO destructive cutover performed yet.**  
**Target Commit Baseline:** `f4d27f88d4c1ae51df3d59fb4e9c715257927dbd` (`master`)

---

## 1. Target Exclusive Supabase Architecture

| Layer | Target Technology | Status Today |
|---|---|---|
| Primary Database | **Supabase PostgreSQL** (only application DB) | Connected read-only (`SELECT 1` PASS); schema & RLS SQL ready, **not deployed yet** |
| ORM | **Prisma 6** (`backend/prisma/schema.prisma`) | Validated & generated (`v6.19.3`); controllers still on Mongoose |
| Customer & Admin Auth | **Supabase Auth** (Email OTP, single project) | SDK + backend JWT middleware built; legacy JWT/OTP routes still active |
| File / Image Storage | **Supabase Storage** (menu & gallery uploads) | Currently `multer.diskStorage` → `backend/uploads/` served via `/images` |
| Backend API | **Node.js + Express** (validates Supabase JWTs) | Coexists with legacy auth middleware |
| Customer & Admin Apps | **React + Vite** (`frontend/`, `admin/`) | Dual-mode Supabase OTP integrated; fallback still present |
| Email Delivery | **Supabase Auth SMTP** (+ optional Resend SMTP relay for transactional notifications) | Legacy `emailService.js` + `notificationService.js` (Resend + Nodemailer) still exist |
| Prototype Mode | `PROTOTYPE_MODE=true` | Preserved throughout migration |

---

## 2. Complete Dependency Audit

### 2.1 MongoDB / Mongoose Dependencies to Migrate & Later Retire
- **Package**: `mongoose` (`^8.1.1`) in `backend/package.json` and `mongodb-memory-server` (`^11.4.0`) in `devDependencies`.
- **Database Config**: `backend/config/db.js`.
- **Models (`backend/models/` — 10 files)**:
  - Migrate to Prisma: `userModel.js`, `foodModel.js`, `orderModel.js`, `reservationModel.js`, `eventInquiryModel.js`, `contactModel.js`, `galleryModel.js`, `stayInquiryModel.js` (archive/map cleanly).
  - **Retire completely** (handled natively by Supabase Auth): `otpChallengeModel.js`, `revokedTokenModel.js`.
- **Modular Room Booking Models**: `backend/src/modules/roomBookings/roomBooking.model.js` (`Room`, `RoomAvailability`, `RoomBooking`, `RoomBookingGuest`, `RoomBookingStatusHistory`).
- **Controllers (`backend/controllers/` — 9 files)**:
  - `accommodationController.js`
  - `adminController.js`
  - `cartController.js`
  - `contactController.js`
  - `eventController.js`
  - `foodController.js`
  - `orderController.js`
  - `reservationController.js`
  - `userController.js`
- **Room Booking Module**: `backend/src/modules/roomBookings/` (service, controller, routes, validation).
- **Services**: `backend/services/dashboardService.js`, `backend/services/orderService.js`.
- **Middleware**: `backend/middleware/auth.js`, `backend/middleware/adminAuth.js`, `backend/middleware/optionalAuth.js`, `backend/middleware/errorHandler.js` (`isValidObjectId` → UUID validator `isValidUuid`).
- **Utilities / Scripts**: `backend/src/utils/adminProvision.js`, `backend/scripts/seedAdmin.js`, `backend/scripts/seedPrototypeDemo.js`, `backend/scripts/seedFiveRecordTestSuite.js`.
- **Env Variables to Retire After Cutover**: `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_DAYS`, `PASSWORD_RESET_MINUTES`, `OTP_EXPIRY_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`.

### 2.2 Legacy Custom OTP Dependencies to Retire After Cutover
- `backend/models/otpChallengeModel.js`
- `backend/services/otpService.js`
- `backend/services/emailService.js` (OTP-only Resend wrapper)
- `backend/controllers/userController.js`: `requestEmailOtp`, `verifyEmailOtp`, `getDevLastOtp`
- `backend/routes/userRoute.js`: `/request-otp`, `/verify-otp`, `/dev/last-otp`
- `backend/middleware/rateLimit.js`: `otpRequestIpLimiter`, `otpRequestEmailLimiter`, `otpVerifyLimiter`
- `frontend/src/components/LoginPopup/LoginPopup.jsx`: remove axios fallback to `/api/user/request-otp` and `/api/user/verify-otp` (and update `frontend/src/tests/app.test.jsx` mocks to mock Supabase SDK).

### 2.3 Email Architecture Decision
- **Prototype Testing**: Supabase's built-in email provider works for quick smoke tests of authorized project team addresses, **but** is strictly rate-limited (low hourly cap) and not intended for external/customer delivery.
- **Production**: Configure **Supabase Custom SMTP** backed by **Resend** (`smtp.resend.com`, port `465` or `587`, user `resend`, password `<RESEND_API_KEY>`, verified domain sender).
- **Single-Provider Consolidation**:
  - **Authentication emails (OTP)**: Exclusively sent by Supabase Auth via Custom SMTP.
  - **Transactional notifications** (order updates, booking status changes, admin alerts): Reuse the exact same Resend SMTP credentials in `notificationService.js` via Nodemailer (or remove direct `resend` SDK dependency once consolidated, keeping **one** SMTP provider and zero duplicate auth email logic).

### 2.4 Local File Uploads → Supabase Storage
- Currently `backend/middleware/upload.js` uses `multer.diskStorage` writing to `backend/uploads/` and served at `/images` (`app.js`), and `foodController.js` unlinks local files.
- **Target**: Switch `multer` to `multer.memoryStorage()`, validate MIME/magic bytes as today, upload to a public Supabase Storage bucket (`utopia-media`, folders: `menu/`, `gallery/`), store the resulting public URL in `food_items.image_url` / `gallery_items.image_url`, and enforce **admin-only upload/delete policies** via backend `requireAdmin` + Storage RLS policies. (Note: Render free tier has an ephemeral filesystem, so moving to Supabase Storage also eliminates lost uploaded images across redeploys!)

---

## 3. Phased Cutover Implementation Plan

### Phase 0 — Pre-Flight & Safety Backups *(No Code Cutover)*
1. Back up MongoDB Atlas (`mongodump --archive=... --gzip`) to secure offline storage.
2. Add `?pgbouncer=true` to `DATABASE_URL` in `backend/.env` and Render Environment variables.
3. Confirm `DIRECT_URL` uses port `5432`.
4. Verify Supabase Auth redirect URLs (`localhost:5173`, `localhost:5174`, both Vercel URLs).
5. **Gate**: Backups verified; owner approves schema deployment.

### Phase 1 — Deploy Schema & RLS to Supabase PostgreSQL
1. Run `cd backend && npx prisma migrate deploy` (applies `20261225000000_init/migration.sql`).
2. Apply `backend/prisma/rls.sql` in Supabase SQL Editor.
3. Create Supabase Storage bucket `utopia-media` (public read, admin-only write/delete).
4. **Gate**: All 18 tables exist, RLS enabled on 18/18 tables, `SELECT 1` and RLS policy probe pass.

### Phase 2 — Data Migration Dry-Run & Reconciliation *(MongoDB Read-Only)*
1. Run `node backend/scripts/migrateMongoToSupabase.js` (default `--dry-run`).
2. Extend `migrateMongoToSupabase.js` to also copy `table_reservations`, `event_inquiries`, `contact_inquiries`, `gallery_items`, and `stay_inquiries` (currently counted only — add upsert loops).
3. Review `migration-reconciliation-dry-run.json` (0 errors, expected counts match MongoDB).
4. Execute `node backend/scripts/migrateMongoToSupabase.js --execute`.
5. Re-run reconciliation: confirm exact row counts and monetary sums (`food_orders.grand_total`, `room_bookings.total_amount`, `verified` vs `pending` totals).
6. **Gate**: 100% reconciliation sign-off. **MongoDB stays read-only/live as rollback safety net.**

### Phase 3 — Migrate Backend Data Access Layer to Prisma
Migrate services & controllers in independently testable batches:
1. **Batch A (Catalog & Content)**: `foodController.js`, `galleryRoute.js` (+ Supabase Storage upload helper replacing `diskStorage`).
2. **Batch B (Inquiries)**: `contactController.js`, `eventController.js`, `reservationController.js` (with `uniq_active_table_reservation` conflict handling).
3. **Batch C (Room Bookings)**: `src/modules/roomBookings/` → Prisma `$transaction` for atomic `room_availability` reserve/release, `room_booking_guests`, `room_booking_status_history`, stats, CSV export.
4. **Batch D (Cart, Food Orders & Payments)**: `cartController.js`, `orderService.js`, `orderController.js` → Prisma `$transaction` for `food_orders` + `food_order_items` + `food_payments`, partial unique `uniq_active_food_upi_utr`, idempotency, strict revenue math.
5. **Batch E (Admin & Dashboard)**: `adminController.js`, `dashboardService.js` → Prisma aggregations (`aggregate`, `groupBy`, parameterized `$queryRaw` for strict collected-revenue totals).
6. **Batch F (Auth & Error Handler)**: Switch all protected routes to `authenticateSupabaseUser` / `requireCustomer` / `requireAdmin`. Replace `isValidObjectId` with `isValidUuid`.
7. **Gate**: All backend API routes run solely on Prisma + Supabase Auth with zero Mongoose imports.

### Phase 4 — Supabase Storage Integration
1. Add `backend/services/storageService.js` using `getSupabaseServiceClient().storage.from('utopia-media')`.
2. Update `backend/middleware/upload.js` to `multer.memoryStorage()` (keep file size & magic-byte validation).
3. Update `foodController.js` & `galleryRoute.js` to upload/delete images in Supabase Storage.
4. **Gate**: Menu item & gallery image CRUD verified without touching local disk.

### Phase 5 — Single-Provider Email Consolidation
1. Configure Resend Custom SMTP in Supabase Auth Dashboard (`smtp.resend.com`, 5-min OTP expiry, `{{ .Token }}` template).
2. Remove direct `resend` OTP sender (`emailService.js` / `otpService.js`) and consolidate `notificationService.js` on shared SMTP config (keeping `PROTOTYPE_MODE=true` preview/mock guard).
3. **Gate**: Test real OTP email delivery and verify zero duplicate email systems.

### Phase 6 — Frontend & Admin Hard Cutover
1. Remove legacy password/OTP axios fallbacks in `frontend/src/components/LoginPopup/LoginPopup.jsx` and `StoreContext.jsx`.
2. Remove legacy username/password tab fallback in `admin/src/pages/Login/AdminLogin.jsx` and `AdminAuthContext.jsx`.
3. Update all API calls to send Supabase session `Authorization: Bearer <access_token>` (auto-refreshed via SDK `onAuthStateChange`).
4. **Gate**: Customer & Admin tests pass using mocked Supabase Auth; `npm run lint` and `npm run build` succeed with 0 warnings.

### Phase 7 — Verification & Testing
- Backend integration tests against an isolated PostgreSQL test database (or mocked Prisma unit tests + live staging verification).
- Verify 5 independent synthetic customer datasets (OTP signup/login, profile, room booking, food order, UPI verification, strict revenue separation, logout, cross-customer isolation).
- Verify live RLS policies using anon & customer JWTs (cannot read other users' orders/bookings, cannot update `payment_status`, cannot access `admin_users`).
- Production builds + Vercel/Render staging smoke tests.

### Phase 8 — Cleanup (ONLY After Verified Production Cutover)
Remove obsolete files & dependencies:
- `backend/config/db.js`
- `backend/models/*.js` (all 10 legacy Mongoose models)
- `backend/services/otpService.js`, `backend/services/emailService.js`
- `backend/src/modules/roomBookings/roomBooking.model.js`
- `backend/src/utils/adminProvision.js` (replace with `admin_users` provisioning script by email/auth UUID)
- Legacy routes/middleware: `auth.js`, `adminAuth.js`, `optionalAuth.js` (once replaced everywhere by `supabaseAuth.js`)
- `npm uninstall mongoose mongodb-memory-server resend` (keep `nodemailer` if using Resend SMTP relay for transactional notifications)
- Remove obsolete MongoDB/JWT/OTP env vars from `.env.example`, `render.yaml`, and docs.

### Phase 9 — Final Sign-Off & MongoDB Retirement Window
- Keep MongoDB Atlas backup snapshot archived for at least **30 days** post-cutover.
- Only delete MongoDB Atlas cluster after explicit owner approval confirming zero regressions in live operations.

---

## 4. Rollback Safety
Before Phase 8 cleanup, rollback is instant:
- Re-enable legacy MongoDB routes / env vars on Render and redeploy the previous Git tag (`f4d27f8`).
- Because MongoDB is never mutated or deleted during Phases 0–7, zero data loss occurs on rollback.

---

## 5. Immediate Blockers Requiring Owner Input Before Executing Phase 1+
1. **Approval to execute Phase 1 (`prisma migrate deploy` + `rls.sql`)** against your live Supabase PostgreSQL database.
2. **Existing MongoDB Atlas URI** (currently missing from local `backend/.env`) if data migration/reconciliation needs to run from this workspace.
3. **Update `DATABASE_URL`** to append `?pgbouncer=true` for Supabase transaction pooler compatibility.
4. **Supabase Auth Custom SMTP setup** (Resend API key + verified sender domain in Supabase Dashboard) before testing live production OTP emails.
5. **Confirm whether `PROTOTYPE_MODE=true` stays enabled** throughout the cutover (recommended default).
