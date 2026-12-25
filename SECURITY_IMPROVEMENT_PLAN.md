# Security Improvement Plan — The Utopia Resort & Restaurant

## 1. Authentication & Admin Access Hardening
- **No hardcoded credentials**: Admin username (`namami`) and password hash (`ADMIN_PASSWORD_HASH`) are supplied ONLY through protected environment variables on Render/local `.env` (gitignored).
- **Username + Email Admin Login**: `loginAdmin` accepts `username` or `email`, requires `role === 'admin'`, never allows public admin registration, and never converts admin accounts via Email OTP.
- **Brute-Force Lockout**: Track `loginFailedAttempts` and `loginLockedUntil` (15-minute lockout after 5 consecutive failed admin logins), layered on top of IP rate limiting (`authLimiter`).
- **Session Hygiene**: Maintain `tokenVersion`, JWT `jti` revocation (`revokedTokenModel`), atomic refresh-token rotation, and explicit logout endpoints.

## 2. Email OTP Hardening
- Cryptographically secure 6-digit OTP (`crypto.randomInt`).
- Keyed HMAC-SHA256 hash only (`crypto.timingSafeEqual` verification).
- Single-use atomic `findOneAndUpdate` consumption.
- 5-minute expiry, max 5 attempts, 60-second resend cooldown, IP + email rate limits, generic anti-enumeration responses.
- Never log OTPs, API keys, tokens, or OTP hashes (`logger.js` redaction list expanded).

## 3. Payment & Financial Integrity
- UPI UTR submissions NEVER auto-verify. Manual atomic admin verification required.
- Duplicate active/verified UTR blocked by partial unique MongoDB index on BOTH `orders` and `roomBookings`.
- Revenue reporting strictly excludes `Pending`, `Submitted`, `Rejected`, and `Cancelled` payments from collected revenue.

## 4. Authorization, Isolation & Input Safety
- Strict ownership checks (`userId === req.user.id`) on all customer orders, room bookings, and profile endpoints.
- Global NoSQL operator & prototype pollution sanitizer (`sanitizeRequest`).
- CSV export utility escapes formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Non-blocking email delivery with HTML escaping (`escapeHtml`) and deduplication key tracking.
- Maintain `PROTOTYPE_MODE=true` until resort management approves live operations.
