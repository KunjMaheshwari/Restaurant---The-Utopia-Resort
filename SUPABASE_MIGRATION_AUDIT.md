# Supabase Migration Audit — The Utopia Resort & Restaurant

**Audit Date:** 2026-12-25  
**Baseline Commit:** `3997df36897725e8f67acc14f76a6faca9bce5ff` (`master`)

## 1. Current Architecture Summary
- **Customer Frontend (`frontend/`)**: React 18 + Vite 5 + React Router 6 + Axios + Lucide + Motion (Light/Dark theme).
- **Admin Frontend (`admin/`)**: React 18 + Vite 5 + React Router 6 + Axios + Lucide (Light/Dark theme).
- **Backend (`backend/`)**: Node.js >=20 (ESM), Express 4.18, Mongoose 8.1 (MongoDB Atlas `utopia-resort-prototype`), Helmet, CORS, rate limiting, `sanitizeRequest`, `PROTOTYPE_MODE` safety default (`!== 'false'`).
- **Baseline Tests**: 11 backend suites (79/79), frontend (11/11), admin (8/8).

## 2. Existing Mongoose Models Inventory (15 Models)
| Model | File | Key Relationships / Indexes |
|---|---|---|
| `user` | `models/userModel.js` | Unique `email`, sparse unique `username`, `role` (`customer\|admin`), `cartData`, `tokenVersion`, `refreshTokens`, `loginFailedAttempts` |
| `otpChallenge` | `models/otpChallengeModel.js` | TTL `expiresAt`, partial unique active challenge per email (replaced by Supabase Auth — **not migrated to Postgres**) |
| `revokedToken` | `models/revokedTokenModel.js` | TTL `expiresAt` (legacy JWT logout revocation; Supabase Auth manages sessions) |
| `food` | `models/foodModel.js` | `category`, `price`, `available`, `featured`, `isVegetarian`, text index |
| `order` | `models/orderModel.js` | `userId`, unique sparse `orderReference`, `items[]`, monetary breakdown, `paymentMethod`, `paymentStatus`, partial unique `uniq_active_upi_utr`, `statusHistory[]` |
| `reservation` | `models/reservationModel.js` | `userId`, `email`, `date`, `time`, partial unique `uniq_active_reservation_slot` |
| `stayInquiry` | `models/stayInquiryModel.js` | `userId`, `roomCategory`, `checkIn`, `checkOut`, partial unique `uniq_pending_stay_inquiry` |
| `eventInquiry` | `models/eventInquiryModel.js` | `userId`, `eventType`, `eventDate`, `guestCount` |
| `contact` | `models/contactModel.js` | `userId`, `email`, `subject`, `message`, `status` |
| `gallery` | `models/galleryModel.js` | `category`, `imageUrl`, `published`, `sortOrder` |
| `Room` | `src/modules/roomBookings/roomBooking.model.js` | 5 verified categories, nullable `livePricePerNight` & `totalInventory` |
| `RoomAvailability` | `src/modules/roomBookings/roomBooking.model.js` | Unique `{ roomCategory, date }`, atomic `reservedRooms` |
| `RoomBooking` | `src/modules/roomBookings/roomBooking.model.js` | Unique `bookingReference`, `userId`, `roomCategory`, dates, occupancy, pricing, payment, `bookingStatus` (`Pending` default), partial unique overlap & UTR indexes |
| `RoomBookingGuest` | `src/modules/roomBookings/roomBooking.model.js` | FK `bookingId` |
| `RoomBookingStatusHistory` | `src/modules/roomBookings/roomBooking.model.js` | FK `bookingId`, append-only audit log |

## 3. Existing Environment & Credentials Check
- No `.env` files exist in the repository.
- No `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `DIRECT_URL` environment variables are set in this local environment.
- Therefore, **Phase 1–11 migration artifacts are built safely alongside MongoDB without destroying MongoDB data or claiming live Supabase connectivity**.

## 4. Non-Destructive Cutover Strategy
1. Add Prisma schema, SQL migration, RLS policies, and safe dry-run Mongo→Postgres ETL script.
2. Add Supabase Auth SDK + Express verification middleware (`authenticateSupabaseUser`, `requireCustomer`, `requireAdmin`) **coexisting** with existing routes until owner configures Supabase keys.
3. Add Supabase Email OTP support in `frontend/` and `admin/` (activating automatically when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are configured).
4. Once owner provides live credentials, run: `prisma migrate deploy` → `rls.sql` → `migrateMongoToSupabase.js --dry-run` → verify reconciliation → `--execute` → test live OTP & RLS → approve cutover.
