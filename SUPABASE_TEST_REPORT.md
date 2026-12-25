# Supabase Test Report

**Date:** 2026-12-25

## Executed Automated Verification
1. **Prisma Schema & Client**:
   - `npx prisma validate` → **PASS** (`schema.prisma` valid).
   - `npx prisma generate` → **PASS** (`@prisma/client v6.19.3` generated).
2. **Backend Suites (`backend/tests/`)**:
   - New suite `tests/supabase-auth-and-migration.test.js` covers:
     - `/api/auth/supabase/status` secret-leak guard
     - Missing/invalid/expired Bearer token rejection (`401`)
     - Spoofed `req.body.userId` & `req.body.role` neutralization
     - Customer blocked from admin endpoint (`403`)
     - Env-provisioned admin allowed via `requireAdmin`
     - Deterministic UUIDv5 mapping idempotency & cross-entity uniqueness
     - Legacy status/payment mapper accuracy
     - Structural verification of `ENABLE ROW LEVEL SECURITY` on all 18 tables, `is_active_admin()`, partial unique UTR indexes, `CHECK` constraints, and zero password/OTP columns
   - Existing 11 suites preserved and re-run cleanly.
3. **Frontend (`frontend/`)**: `11/11` unit tests **PASS**, ESLint `0` errors/warnings, Vite production build **PASS**.
4. **Admin (`admin/`)**: `8/8` unit tests **PASS**, ESLint `0` errors/warnings, Vite production build **PASS**.

## Not Yet Run (Requires Live Supabase Credentials)
- Live `prisma migrate deploy` & `rls.sql` execution against real Supabase PostgreSQL.
- Live RLS cross-user isolation tests using real Supabase anon & authenticated JWTs.
- Live `signInWithOtp` / `verifyOtp` email delivery test via Resend custom SMTP.
- Live `migrateMongoToSupabase.js --dry-run` / `--execute` reconciliation against production Atlas & Supabase.
