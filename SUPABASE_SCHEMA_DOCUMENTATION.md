# Supabase PostgreSQL Schema Documentation

Schema source: [schema.prisma](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/prisma/schema.prisma)  
Initial SQL migration: [migration.sql](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/prisma/migrations/20261225000000_init/migration.sql)  
RLS policies: [rls.sql](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/prisma/rls.sql)

## Tables (18 Normalized Tables)
1. `user_profiles` — Customer profile metadata linked to `auth.users.id`. Zero passwords/OTPs.
2. `admin_users` — Separate table for admin authorization (`admin`, `super_admin`).
3. `auth_profile_metadata` — Sign-in metadata (`auth_provider`, `sign_in_count`, locale).
4. `food_categories` — Normalized menu categories.
5. `food_items` — Pure vegetarian menu items (`NUMERIC(12,2)` price, `CHECK > 0`).
6. `food_orders` — Food orders with `order_reference`, monetary breakdown, `idempotency_key`, statuses.
7. `food_order_items` — Line items linked to `food_orders` & optional `food_items`.
8. `food_payments` — Independent payment tracking with partial unique `uniq_active_food_upi_utr`.
9. `room_categories` — 5 verified categories (`live_price_per_night` & `total_inventory` nullable).
10. `room_availability` — Per-room, per-date inventory with `CHECK (reserved + blocked <= total)`.
11. `room_bookings` — Complete booking requests (`Pending` default), `booking_reference`, partial unique UTR index, `CHECK (check_out > check_in)`.
12. `room_booking_guests` — Guest details per booking.
13. `room_booking_status_history` — Append-only audit log per booking.
14. `table_reservations` — Dining reservations with partial unique active slot index.
15. `event_inquiries` — Wedding & event inquiries.
16. `contact_inquiries` — Concierge contact submissions.
17. `gallery_items` — Published gallery records.
18. `notifications` — Delivery tracking & deduplication log.
