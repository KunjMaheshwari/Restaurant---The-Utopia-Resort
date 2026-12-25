# Email OTP & Resend Integration Setup

## Target Architecture
- **Authentication OTP**: **Supabase Auth** exclusively handles customer & admin 6-digit Email OTP generation, hashing, expiry, rate limiting, and verification (`signInWithOtp` / `verifyOtp`).
- **SMTP Delivery**: **Resend** configured inside **Supabase Dashboard → Authentication → SMTP Settings**.
- **Transactional Notifications**: [notificationService.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/services/notificationService.js) reuses the same Resend credentials (`RESEND_API_KEY` + `RESEND_FROM_EMAIL`) for booking, food order, payment, and admin alerts when `PROTOTYPE_MODE=false`.

## Backend Environment Variables (NEVER expose to frontends)
```env
PROTOTYPE_MODE=true
RESEND_API_KEY=<set in backend/.env and Render Dashboard, never commit>
RESEND_FROM_EMAIL="THE UTOPIA RESORT <verified-sender@yourdomain.com>"
```

## Supabase Custom SMTP Settings (Resend)
In **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**:
- **Enable Custom SMTP**: ON
- **Host**: `smtp.resend.com`
- **Port**: `465` (SSL) or `587` (STARTTLS)
- **Username**: `resend`
- **Password**: `<RESEND_API_KEY>`
- **Sender email**: verified sender on your Resend domain (required for external recipients)
- **Sender name**: `THE UTOPIA RESORT`
- **Email OTP Expiry**: `300` seconds (5 minutes); include `{{ .Token }}` in the email template.

## Security Guarantees
- `RESEND_API_KEY` is strictly backend-only (verified zero references in `frontend/` and `admin/`).
- `PROTOTYPE_MODE=true` keeps live transactional email dispatch in safe `prototype-preview` mode until explicitly set to `'false'`.
- Legacy custom OTP routes remain temporarily preserved until live Supabase Auth SMTP delivery is verified end-to-end with a verified sending domain.
