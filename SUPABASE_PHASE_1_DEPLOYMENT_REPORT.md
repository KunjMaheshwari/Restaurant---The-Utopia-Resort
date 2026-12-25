# Supabase Phase 1 Deployment Report

**Executed Date:** 2026-12-25  
**Scope:** Phase 1 only — Prisma PostgreSQL schema deployment (`npx prisma migrate deploy`), controlled RLS policy deployment (`backend/prisma/rls.sql`), live RLS isolation verification (rolled back), Prisma validation, and backend test regression check.  
**Safety Guarantees Honored:** Zero MongoDB data migrated, zero MongoDB dependencies removed, `PROTOTYPE_MODE=true` preserved, zero credentials exposed, zero test rows persisted, zero `.env` files committed.

## 1. Pre-Migration Inspection
- **Target Database**: PostgreSQL **`17.12`**, database `postgres`, schema `public`.
- **Connection Mode Inspection**:
  - `DATABASE_URL`: Supabase **Session Pooler** (`pooler.supabase.com`, port **`5432`**). No `?pgbouncer=true` required because session pooler preserves prepared statements (connection string was **not** modified).
  - `DIRECT_URL`: **Direct connection** (port **`5432`**).
- **Existing Objects Before Migration**:
  - Tables in `public`: **`0`**
  - Enums in `public`: **`0`**
  - Routines in `public`: `1` (`rls_auto_enable`, default Supabase routine)
- **Safety Verdict**: Empty target schema; zero risk of overwriting, truncating, or dropping existing objects.

## 2. Migration & RLS Deployment Status
1. **`npx prisma migrate deploy`**: **SUCCEEDED** — applied `20261225000000_init/migration.sql`.
2. **`npx prisma migrate status`**: **`Database schema is up to date!`**
3. **`backend/prisma/rls.sql`**: **COMMITTED_OK** in a single PostgreSQL transaction (52 statements executed after stripping full-line comments).

## 3. Verified Database Objects (`public` schema)
- **Application Tables**: **`18 / 18`** created:
  `admin_users`, `auth_profile_metadata`, `contact_inquiries`, `event_inquiries`, `food_categories`, `food_items`, `food_order_items`, `food_orders`, `food_payments`, `gallery_items`, `notifications`, `room_availability`, `room_booking_guests`, `room_booking_status_history`, `room_bookings`, `room_categories`, `table_reservations`, `user_profiles`
- **RLS Enabled**: **`18 / 18`** (`RLS_DISABLED_TABLES: []`)
- **RLS Policies**: **`33`**
- **Foreign Keys**: **`16`**
- **CHECK Constraints**: **`242`**
- **Indexes**: **`71`**
- **Partial Unique Indexes**: `uniq_active_food_upi_utr`, `uniq_active_room_booking_utr`, `uniq_active_table_reservation` (all **3 / 3** verified)

## 4. Live RLS Isolation Verification (Rolled-Back Transaction)
Tested inside a single PostgreSQL transaction using `SET LOCAL ROLE anon/authenticated` + `request.jwt.claims`, followed by mandatory `ROLLBACK`:

| Test | Result | Expected | Status |
|---|---|---|---|
| `anon` reads `user_profiles` | `0` | `0` | PASS |
| `anon` reads `food_orders` | `0` | `0` | PASS |
| `anon` reads `room_bookings` | `0` | `0` | PASS |
| `anon` reads `admin_users` | `0` | `0` | PASS |
| `anon` reads public `room_categories` | `1` | `1` | PASS |
| Customer A reads own profile | `1` | `1` | PASS |
| Customer A reads own food order | `1` | `1` | PASS |
| Customer A reads Customer B's food order | `0` | `0` | PASS |
| Customer A reads own room booking | `1` | `1` | PASS |
| Customer A reads Customer B's room booking | `0` | `0` | PASS |
| Customer A reads `admin_users` | `0` | `0` | PASS |
| Customer A `public.is_active_admin()` | `false` | `false` | PASS |
| Customer A `UPDATE food_orders SET payment_status='Verified'` | `0` rows | `0` rows | PASS |
| Admin `public.is_active_admin()` | `true` | `true` | PASS |
| Admin reads all profiles / orders / bookings | `3 / 2 / 2` | `3 / 2 / 2` | PASS |
| Rows persisted after `ROLLBACK` | `0` | `0` | PASS |

## 5. Validation & Regression Tests
- **`npx prisma validate`**: **PASS** (`The schema at prisma/schema.prisma is valid`).
- **Backend test suite (`npm test`)**: **PASS** (`12/12` test files, `86/86` tests passed in `38.04s`).

## 6. Next Phase (Requires Separate Owner Approval)
- Phase 2: Migrate existing MongoDB records (dry-run + reconciliation report first; keep MongoDB untouched) **or** begin Phase 3 Prisma controller migration if starting fresh on Supabase.
- Configure Supabase Storage bucket (`utopia-media`) and Supabase Auth Custom SMTP (Resend) before live Email OTP cutover.
