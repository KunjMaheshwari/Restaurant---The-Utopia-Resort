# Supabase Authentication Design — The Utopia Resort & Restaurant

## 1. Identity Architecture
- **Source of truth**: Supabase Auth (`auth.users`) using official `@supabase/supabase-js` SDK.
- **Customer Sign-In**: Passwordless **6-digit Email OTP** via `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })` and `supabase.auth.verifyOtp({ email, token, type: 'email' })`.
- **No custom OTP storage**: Application tables and MongoDB never store OTPs for Supabase Auth sessions.
- **Session handling**: Managed by the official Supabase JS SDK (`persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`).

## 2. Backend Token Verification (`backend/middleware/supabaseAuth.js`)
- `authenticateSupabaseUser`:
  1. Extracts Bearer token from `Authorization` header.
  2. Verifies token via `supabase.auth.getUser(token)` (official Supabase Auth cryptographic/server verification, checking expiry, issuer, signature, and revocation).
  3. Extracts authoritative `authUser.id` (UUID) and `authUser.email`.
  4. Never trusts `req.body.userId`, `req.body.role`, or frontend claims.
  5. Syncs/loads `user_profiles` and checks `admin_users` table separately to attach `req.user = { id, authUserId, email, role }`.
- `requireCustomer`: Requires authenticated active user (`customer` or `admin`).
- `requireAdmin`: Requires explicit `role === 'admin'` backed by `admin_users` (never by customer-editable profile columns).

## 3. Idempotent Profile Synchronization
- First login creates a `user_profiles` row keyed on `auth_user_id` (unique).
- Subsequent logins retrieve the existing row and preserve all historical orders, bookings, and reservations.
- Never overwrites non-empty `full_name` / `phone` with empty strings.
- Never allows public role escalation to `admin`.

## 4. Admin Login Design
- Admin Console (`admin/`) authenticates via Supabase Email OTP (`signInWithOtp` / `verifyOtp`).
- After OTP verification, the backend checks `admin_users` (or env-provisioned `ADMIN_EMAIL` / `ADMIN_USER_ID`) before granting dashboard access.
- Ordinary customers attempting Admin Console login receive `403 Forbidden` and are signed out of the admin UI immediately.

## 5. Email Delivery (Resend via Supabase Custom SMTP)
- Host: `smtp.resend.com`, Port: `465` (SSL) or `587` (STARTTLS)
- Username: `resend`
- Password: `<RESEND_API_KEY>` (entered ONLY in Supabase Dashboard → Authentication → SMTP Settings)
- Sender: Verified domain address in Resend
- OTP Expiry: `300` seconds (5 minutes), 6-digit code in email template (`{{ .Token }}`).
