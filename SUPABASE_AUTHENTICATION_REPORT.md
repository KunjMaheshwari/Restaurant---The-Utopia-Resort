# Supabase Authentication Report

## 1. Customer Authentication Flow
- Official `@supabase/supabase-js` client in [frontend/src/lib/supabaseClient.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/src/lib/supabaseClient.js) uses ONLY `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- [LoginPopup.jsx](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/src/components/LoginPopup/LoginPopup.jsx) calls `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })` and `supabase.auth.verifyOtp({ email, token, type: 'email' })` when Supabase env vars are set, followed by idempotent `POST /api/auth/supabase/sync`.
- Preserves resend cooldown (60s), change-email, invalid/expired OTP error handling, and existing cart synchronization.
- [StoreContext.jsx](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/src/Context/StoreContext.jsx) calls `supabase.auth.signOut()` on logout.

## 2. Admin Authentication Flow
- [admin/src/lib/supabaseClient.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/admin/src/lib/supabaseClient.js) uses ONLY the public anon key.
- [AdminAuthContext.jsx](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/admin/src/context/AdminAuthContext.jsx) and [AdminLogin.jsx](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/admin/src/pages/Login/AdminLogin.jsx) support **Supabase Email OTP** (`shouldCreateUser: false`) verified server-side via `GET /api/auth/supabase/admin/verify`. Non-admin customers receive `403` and are immediately signed out.

## 3. Backend Middleware (`backend/middleware/supabaseAuth.js`)
- `authenticateSupabaseUser` — verifies Bearer token via `supabase.auth.getUser(token)`, strips client-spoofed `req.body.role` and overrides `req.body.userId`, resolves authoritative role from `admin_users` / env allowlist.
- `requireCustomer` & `requireAdmin` — strict role enforcement.
- `syncSupabaseProfile` — idempotent upsert preserving existing non-empty profile fields.

## 4. Live Status
Not yet tested against the live Supabase project because `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` were not present in this local environment.
