# Phase 15 — Accommodation Booking & Inventory Reliability Report

**Date:** 2026-12-25  
**Base Commit:** `b251b93e700d5e13a26ac21b10cfa823955689a4`  
**Mode:** `PROTOTYPE_MODE=true` (zero room tariffs/inventory invented; zero auto-confirmations)

## 1. Real Defects Identified & Fixed

1. **Double-Release Inventory Bug (`updateAdminBookingStatus`)**: Previously, `shouldRelease` evaluated true even on idempotent `Cancelled → Cancelled` or `Rejected → Rejected` transitions, allowing `reserved_rooms` to be decremented twice. Fixed by guarding with `alreadyReleased = ['Rejected', 'Cancelled'].includes(existing.bookingStatus)`.
2. **Concurrent Overbooking Race (`createRoomBooking`)**: Previously checked `remaining < numberOfRooms` in JS inside a default `READ COMMITTED` transaction before calling `update({ increment })`, allowing two simultaneous requests to pass the check and overbook. Replaced with deterministic row ordering + atomic conditional PostgreSQL `UPDATE ... WHERE NOT is_blocked AND (total_rooms - blocked_rooms - reserved_rooms) >= qty` (throwing `409 Conflict` when `0` rows are affected).

## 2. Architecture & Pricing Preserved

- When `room_availability` has no rows for the requested dates (current prototype state), bookings safely operate in `booking_request` mode (**Pending Confirmation** — zero inventory fabricated).
- When `room.livePricePerNight` is `null`, bookings persist `isSamplePricing: true`, `pricePerNight: null`, and `totalAmount: 0.00` (never inventing tariffs).
- Customer ownership isolation (`403 Forbidden`) and idempotency keys remain strictly enforced.

## 3. Companion Documentation

- [ROOM_BOOKING_LIFECYCLE_SPECIFICATION.md](./ROOM_BOOKING_LIFECYCLE_SPECIFICATION.md)
- [ROOM_INVENTORY_CONCURRENCY_DESIGN.md](./ROOM_INVENTORY_CONCURRENCY_DESIGN.md)
- [ROOM_BOOKING_TEST_MATRIX.md](./ROOM_BOOKING_TEST_MATRIX.md)
