# Updated Database Architecture — Supabase PostgreSQL + Prisma

The application now uses **Supabase PostgreSQL** exclusively via **Prisma 6** (`backend/prisma/schema.prisma`). MongoDB/Mongoose has been completely retired from the backend.

## Entity Overview (18 Normalized Tables, All RLS-Enabled)
- **Identity & Access**: `user_profiles` (linked 1:1 to `auth.users.id`), `admin_users` (separate allowlist table for RBAC), `auth_profile_metadata`.
- **Menu & Ordering**: `food_categories`, `food_items`, `food_orders`, `food_order_items`, `food_payments` (with partial unique `uniq_active_food_upi_utr`).
- **Accommodations**: `room_categories`, `room_availability`, `room_bookings` (with partial unique `uniq_active_room_booking_utr` & `CHECK (check_out > check_in)`), `room_booking_guests`, `room_booking_status_history`.
- **Hospitality & Ops**: `table_reservations` (with partial unique `uniq_active_table_reservation`), `event_inquiries`, `contact_inquiries`, `gallery_items`, `notifications`.

## Security & Integrity Highlights
- Zero passwords or OTP hashes stored in application tables; Supabase Auth is the sole identity provider.
- Monetary values stored as `DECIMAL(12, 2)`; all timestamps stored in UTC `TIMESTAMPTZ`.
- All multi-record mutations (order placement, UPI verify/reject, room booking inventory reserve/release, cancellation) execute inside `prisma.$transaction(...)`.
- Row Level Security enabled on `18/18` tables with `33` policies verified live against PostgreSQL 17.12.
- Uploaded media targets Supabase Storage bucket `utopia-media` (zero local disk writes).
