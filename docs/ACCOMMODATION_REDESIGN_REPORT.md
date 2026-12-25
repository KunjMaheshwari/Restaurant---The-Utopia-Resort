# Phase 2 — Accommodation & Booking Enquiry Redesign Report

**Date:** 2026-12-25  
**Base Commit:** `ac4420d7fba43bc4a530ca61bf337751617ff10f`  
**Scope:** Accommodation landing page (`StayPage.jsx` / `StayPage.css`), shared `PageHero.css`, booking request validation & UX, and regression tests.

## 1. Visual & Functional Improvements

1. **Heritage Display Typography & Framing (`StayPage.css`, `PageHero.css`)**
   - Switched `.page-hero__title` and `.stay-room-spread__copy h2` from Manrope (`var(--font-sans)`) to **Cormorant Garamond** (`var(--font-display)`).
   - Upgraded `.page-hero__frame` with the subtle double-rule antique-gold border matching the homepage hero.
   - Refined room card media (`6px` architectural corners, subtle zoom transition on hover) and topped the enquiry panel with a crisp antique-gold accent rule.

2. **Room Booking Request Validation & UX (`StayPage.jsx`)**
   - Added explicit client-side validation before API submission:
     - Full name (min 2 chars), valid email, valid phone (10–18 digits).
     - Past check-in dates rejected (`checkIn < todayIso`).
     - Check-out must be strictly after check-in (`checkOut <= checkIn`).
     - Max 90 nights per enquiry.
   - Added HTML `min` constraints on both date inputs (`#rb-in`, `#rb-out`).
   - Added live night count indicator directly inside the Check-Out label (e.g. `Check-Out * (2 nights)`).
   - Added synchronous `submitInFlightRef` guard preventing duplicate submissions on rapid double-click.
   - Added accessible inline `role="alert"` error banner (`.stay-form-error`) alongside toast notifications so backend or validation failures never vanish unnoticed.
   - Preserved `noValidate` with clear inline feedback and `Authorization: Bearer <token>` on `/api/room-bookings`.
   - Preserved **Pending Confirmation** enquiry workflow (no auto-confirmation, no invented pricing, no inventory locking, `PROTOTYPE_MODE=true`).

3. **Verified Tests (`frontend/src/tests/stayPage.test.jsx`)**
   - All 5 verified room categories rendered with enquiry CTAs.
   - Rejects check-out equal to / before check-in without calling API.
   - Rejects past check-in dates without calling API.
   - Prevents duplicate submissions on rapid double-click and renders **Pending Confirmation** receipt with booking reference.
   - Displays inline `role="alert"` banner on backend API failure.

## 2. Preserved Backend Contracts & Safety

- Zero backend API contracts or Prisma database records modified.
- Zero live OTP requests sent.
- Existing admin room booking management untouched and compatible.

## 3. Known Limitations

- Headless browser screenshot inspection was not executed in this shell environment; please visually confirm the deployed Vercel `/stay` page across desktop and mobile viewports.
