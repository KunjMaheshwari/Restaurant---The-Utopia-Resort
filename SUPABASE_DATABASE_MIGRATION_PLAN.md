# Supabase Database Migration Plan (MongoDB → PostgreSQL via Prisma)

## 1. Design Principles
- **UUID primary keys** across every table.
- **`DECIMAL(12, 2)`** for all monetary columns (zero floating-point rounding drift).
- **UTC `TIMESTAMPTZ`** for all timestamps (`created_at`, `updated_at`, audit events).
- **Strict CHECK constraints** & enums for statuses and non-negative monetary values.
- **No passwords or OTPs** stored in application tables; Supabase Auth (`auth.users`) is the single source of truth for identity.
- **Idempotent deterministic ID mapping** (UUIDv5 derived from MongoDB `ObjectId` hex string) so repeated migration runs detect duplicates safely and preserve every customer ↔ order/booking/reservation relationship.

## 2. Normalized Table Set (18 Tables)
1. `user_profiles` (linked 1:1 to `auth.users.id` via UUID `auth_user_id`)
2. `admin_users` (separate table from customer profiles so customers can never self-promote)
3. `food_categories`
4. `food_items`
5. `food_orders`
6. `food_order_items`
7. `food_payments`
8. `room_categories`
9. `room_availability`
10. `room_bookings`
11. `room_booking_guests`
12. `room_booking_status_history`
13. `table_reservations`
14. `event_inquiries`
15. `contact_inquiries`
16. `gallery_items`
17. `notifications`
18. `auth_profile_metadata`

*(Legacy `stay_inquiries` is also preserved in the migration plan and mapped safely into `room_bookings` or kept read-only in MongoDB until reconciled.)*

## 3. MongoDB → PostgreSQL Migration Safety Protocol
- Script: `backend/scripts/migrateMongoToSupabase.js`.
- **Default mode: `--dry-run`** (zero writes to PostgreSQL).
- Explicit `--execute` flag required to insert records via Prisma transactions (`createMany`/`upsert` idempotent).
- Tracks `inserted`, `skippedDuplicate`, `failed`, and outputs a full JSON reconciliation report comparing MongoDB counts vs PostgreSQL counts.
- **Never deletes or mutates MongoDB data.**

## 4. Cutover Gate (Owner Approval Required)
MongoDB must remain live and intact until:
1. `prisma migrate deploy` succeeds on the target Supabase project.
2. `backend/prisma/rls.sql` is applied and RLS policies are verified with both `anon` and authenticated test JWTs.
3. `migrateMongoToSupabase.js --dry-run` passes with zero unexpected failures.
4. `--execute` reconciliation confirms exact row counts and monetary sums match.
5. Customer and Admin live flows pass against the real Supabase project.
