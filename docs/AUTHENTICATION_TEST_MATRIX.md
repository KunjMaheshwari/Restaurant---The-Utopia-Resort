# Authentication Test Matrix — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Legend:** `Automated Pass` · `Live Read-Only Verified` · `Blocked / Pending Approval`

| Test Scenario | Layer | Result | Evidence |
|---|---|---|---|
| Customer 8-digit OTP input, reject <8 digits, strip non-numeric | Frontend | **Automated Pass** | `frontend/src/tests/otpAuth.test.jsx` |
| Customer paste formatted 8-digit OTP (`8765-4321`) | Frontend | **Automated Pass** | `frontend/src/tests/otpAuth.test.jsx` |
| Customer double-click duplicate OTP request prevention | Frontend | **Automated Pass** | `frontend/src/tests/otpAuth.test.jsx` |
| Customer 60s resend cooldown persisted across remounts | Frontend | **Automated Pass** | `frontend/src/tests/otpAuth.test.jsx` |
| Customer `over_email_send_rate_limit` & `over_request_rate_limit` | Frontend | **Automated Pass** | `frontend/src/tests/otpAuth.test.jsx` |
| Customer `VITE_SUPABASE_URL` origin normalization (`PGRST125` fix) | Frontend | **Automated Pass** | `frontend/src/tests/supabaseUrl.test.js` |
| Customer `Authorization: Bearer` sent on authenticated cart/order APIs | Frontend | **Automated Pass** | `frontend/src/tests/app.test.jsx` |
| Customer `onAuthStateChange` token refresh & sign-out sync | Frontend | **Code Added & Built** | `frontend/src/Context/StoreContext.jsx` |
| Admin 8-digit OTP input, reject <8, paste, double-click, cooldown | Admin | **Automated Pass** | `admin/src/tests/otpAuth.test.jsx` |
| Admin `shouldCreateUser: false` | Admin | **Code Verified** | `admin/src/context/AdminAuthContext.jsx:93` |
| Admin non-admin credential rejection | Admin | **Automated Pass** | `admin/src/tests/admin.test.jsx` |
| Admin `onAuthStateChange` token refresh (re-checks `/api/user/me`) | Admin | **Code Added & Built** | `admin/src/context/AdminAuthContext.jsx` |
| Backend ignores spoofed `body.userId` / `body.role`, blocks customer from admin | Backend | **Automated Pass** | `backend/tests/supabase-auth-and-migration.test.js` |
| Backend `/api/auth/supabase/status` reports `supabase_email_otp` & no secrets | Backend / Live | **Live Read-Only Verified** | Render `/api/auth/supabase/status` (`200 OK`) |
| Resend domain DNS verification (`VERIFIED_COUNT >= 1`) | External | **Blocked (`0` verified)** | Read-only Resend API check (`1` domain, `0` verified) |
| Live 8-digit Email OTP login (Customer & Admin production URLs) | External | **Blocked / Pending Approval** | Paused per rate-limit safety policy |
