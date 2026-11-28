# Deployment Environment Variable Checklist

Never commit real `.env` files or secret keys to Git. Configure each variable below in the respective hosting platform (Render for Backend; Vercel for Customer Frontend and Admin Console).

---

## Complete Environment Variable Matrix

| Variable | Application | Required | Purpose |
| --- | --- | --- | --- |
| `PORT` | Backend (Render) | Optional (defaults `4000`) | HTTP listen port |
| `NODE_ENV` | Backend (Render) | Yes (`production`) | Enables production security checks (24+ char `JWT_SECRET`, sanitized errors) |
| `PROTOTYPE_MODE` | Backend (Render) | Yes (`true` for prototype) | Fail-safe toggle; keeps mock OTP/notifications & demo QR placeholder active unless explicitly `'false'` |
| `MONGODB_URI` | Backend (Render) | **Yes** | MongoDB Atlas connection URI (use isolated prototype DB before approval) |
| `JWT_SECRET` | Backend (Render) | **Yes** (min 24+ chars in prod) | Signs JWT access tokens and keys HMAC-SHA256 OTP hashes |
| `JWT_EXPIRES_IN` | Backend (Render) | Optional (defaults `7d`) | Access token lifetime |
| `JWT_REFRESH_DAYS` | Backend (Render) | Optional (defaults `30`) | Refresh token lifetime in days |
| `PASSWORD_RESET_MINUTES` | Backend (Render) | Optional (defaults `15`) | Password reset token validity window |
| `FRONTEND_URL` | Backend (Render) | **Yes** in prod | Customer website origin (`https://the-utopia-resort-restaurant.vercel.app`) for CORS & links |
| `ADMIN_URL` | Backend (Render) | **Yes** in prod | Admin console origin for CORS allowlist |
| `ALLOWED_ORIGINS` | Backend (Render) | **Yes** in prod | Comma-separated CORS allowlist of frontend + admin origins |
| `DELIVERY_CHARGE_INR` | Backend (Render) | Optional (defaults `50`) | Flat delivery fee in INR added to restaurant orders |
| `TAX_RATE_PERCENT` | Backend (Render) | Optional (defaults `0`) | Restaurant tax percentage (`0–50`) |
| `RESEND_API_KEY` | Backend (Render) | Required when `PROTOTYPE_MODE=false` | Resend API key for transactional Email OTP delivery (**backend only — never expose in frontend**) |
| `RESEND_FROM_EMAIL` | Backend (Render) | Required when `PROTOTYPE_MODE=false` | Verified sender address in Resend (e.g., `THE UTOPIA RESORT <no-reply@theutopiaresort.com>`) |
| `OTP_EXPIRY_MINUTES` | Backend (Render) | Optional (defaults `5`) | Email OTP expiration window in minutes (`1–30`) |
| `OTP_MAX_ATTEMPTS` | Backend (Render) | Optional (defaults `5`) | Maximum incorrect OTP attempts before lockout (`1–10`) |
| `OTP_RESEND_COOLDOWN_SECONDS` | Backend (Render) | Optional (defaults `60`) | Cooldown in seconds between OTP requests for the same email |
| `OTP_HASH_SECRET` | Backend (Render) | Optional (falls back to `JWT_SECRET`) | Optional dedicated HMAC key for OTP hashing |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` | Backend (Render) | Optional | Non-OTP hospitality notification SMTP settings (disabled while `PROTOTYPE_MODE=true`) |
| `ADMIN_NOTIFICATION_EMAIL` | Backend (Render) | Optional | Resort staff notification recipient |
| `VITE_API_URL` | Customer Frontend (Vercel) | **Yes** | Deployed Render backend base URL (e.g., `https://utopia-resort-api.onrender.com`) — no trailing slash |
| `VITE_PROTOTYPE_MODE` | Customer Frontend (Vercel) | Yes (`true` for prototype) | Displays Prototype Banner, Demo UPI QR Placeholder, and sample contact details |
| `VITE_API_URL` | Admin Console (Vercel) | **Yes** | Deployed Render backend base URL — no trailing slash |
| `VITE_PROTOTYPE_MODE` | Admin Console (Vercel) | Yes (`true` for prototype) | Displays Demo Admin Console Prototype notice banner |
