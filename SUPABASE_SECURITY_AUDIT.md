# Supabase Security Audit

## Verified Security Controls
1. **Zero Service-Role Exposure**: `SUPABASE_SERVICE_ROLE_KEY` is referenced ONLY in `backend/config/supabase.js` and `render.yaml` (`sync: false`). Frontends accept only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. **No Passwords or OTPs in App Tables**: `user_profiles`, `admin_users`, and all migration SQL contain zero password or OTP columns; Supabase Auth (`auth.users`) is the sole identity store.
3. **Strict Role Separation**: Admin authorization reads from the dedicated `admin_users` table (or env `ADMIN_EMAIL`), never from client-editable profile columns or request body claims.
4. **Row Level Security (RLS)**: `backend/prisma/rls.sql` enables RLS on all 18 tables, blocks cross-customer reads, prevents customers from updating `payment_status` or promoting roles, restricts `admin_users` and `notifications` to active admins/service-role, and restricts public (`anon`) reads to active menu/room/gallery records.
5. **Dual-Mode Non-Destructive Safety**: Existing MongoDB database remains untouched until live reconciliation passes and owner approves cutover.
6. **Prototype Mode Preserved**: `PROTOTYPE_MODE=true` default remains intact.
