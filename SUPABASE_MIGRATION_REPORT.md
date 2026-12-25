# Supabase Migration Report — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Status:** Schema, migrations, RLS policies, dry-run migrator, Auth SDK, Express verification middleware, and tests **complete** — awaiting owner-supplied live Supabase credentials for cloud execution and final cutover.

## 1. Architecture Changes
- Added Prisma 6 + `@supabase/supabase-js` to `backend/`; added `@supabase/supabase-js` to `frontend/` and `admin/`.
- Preserved MongoDB/Mongoose cleanly in dual-mode compatibility so **zero existing functionality, data, or tests were broken** and MongoDB was **not** deleted or modified.
- Added `/api/auth/supabase/*` endpoints alongside existing `/api/user/*` endpoints.

## 2. Database Schema & Migrations
- [schema.prisma](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/prisma/schema.prisma) — **18 normalized PostgreSQL tables** with UUID PKs, `DECIMAL(12,2)` monetary columns, UTC `TIMESTAMPTZ`, foreign keys, indexes, and zero password/OTP columns. Validated via `npx prisma validate` and generated via `npx prisma generate`.
- [migration.sql](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/prisma/migrations/20261225000000_init/migration.sql) — Initial DDL with `CHECK` constraints (`price > 0`, non-negative amounts, `check_out > check_in`, room availability caps) and partial unique indexes (`uniq_active_food_upi_utr`, `uniq_active_room_booking_utr`, `uniq_active_table_reservation`).
- [rls.sql](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/prisma/rls.sql) — Row Level Security enabled on all 18 tables.
- [migrateMongoToSupabase.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/scripts/migrateMongoToSupabase.js) — Safe, idempotent, **dry-run default** ETL script using deterministic UUIDv5 ID mapping (`src/utils/migrationMapper.js`) and JSON reconciliation reports.

## 3. External Setup Still Requiring Owner Action
1. Obtain from Supabase Dashboard → Project Settings:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (API settings)
   - `DATABASE_URL` (pooled pgBouncer connection string) and `DIRECT_URL` (direct port 5432 string)
2. Set variables in Render & Vercel (never commit `.env` files; never put `SUPABASE_SERVICE_ROLE_KEY` in Vercel).
3. Run against live Supabase DB:
   - `cd backend && npx prisma migrate deploy`
   - Run `backend/prisma/rls.sql` in Supabase SQL Editor.
4. Configure Resend custom SMTP in Supabase Auth (`smtp.resend.com`, port `465`/`587`, username `resend`, password `<RESEND_API_KEY>`).
5. Run safe migration:
   - `cd backend && node scripts/migrateMongoToSupabase.js` (dry-run)
   - Review `migration-reconciliation-dry-run.json`
   - Run `node scripts/migrateMongoToSupabase.js --execute` after approving cutover.
6. Test live Email OTP delivery and RLS isolation with real Supabase JWTs before switching `PROTOTYPE_MODE=false` or retiring MongoDB.
