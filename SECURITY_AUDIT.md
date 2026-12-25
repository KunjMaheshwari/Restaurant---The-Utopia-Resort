# Security Audit — The Utopia Resort & Restaurant

## Verified Controls (Implemented & Tested)
1. **Admin Credential Hygiene**: Zero hardcoded passwords in source, frontend, admin, or `render.yaml`. Env-based `ADMIN_USERNAME` + bcrypt `ADMIN_PASSWORD_HASH` provisioning (`backend/src/utils/adminProvision.js`). Neither `username` nor `password` is ever returned by APIs.
2. **Brute-Force & Session Defense**: 5-attempt admin lockout (15 min) + IP rate limits + JWT `jti` revocation + `tokenVersion` invalidation + atomic refresh-token rotation.
3. **Email OTP Security**: CSPRNG 6-digit codes, HMAC-SHA256 hash only, constant-time compare, single-use atomic consumption, 5-min expiry, 5 max attempts, 60s resend cooldown, IP & email limiters, anti-enumeration responses, admin isolation.
4. **Payment & Revenue Integrity**: UPI UTR never auto-verifies; partial unique indexes block duplicate active/verified UTRs on both orders and room bookings; pending/rejected/cancelled records excluded from collected revenue.
5. **Authorization & Isolation**: Strict `userId` ownership checks across orders, room bookings, and profile history; `adminAuth` gates all admin endpoints.
6. **Injection & Export Safety**: Global NoSQL operator & prototype pollution sanitizer (`sanitizeRequest`), HTML escaping in email templates, CSV formula-injection neutralization (`src/utils/csv.js`).
7. **Secret Log Redaction**: `utils/logger.js` redacts passwords, password hashes, OTPs, OTP hashes, tokens, API keys, and secrets.

## Residual / External Recommendations
- Rotate any previously exposed secrets in Render/Atlas if ever shared outside secure env settings.
- Plan a future maintenance cycle to review legacy indirect npm advisories (e.g., `express` 4 / `vite` 5 / `vitest` 2) with full regression testing.
