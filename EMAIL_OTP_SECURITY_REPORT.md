# Email OTP Authentication — Security Report

**Date**: 2026-11-29  
**Scope**: Resend Email OTP Authentication & Customer Data Retrieval

---

## 1. Threat Model & Mitigations

| Control | Implementation |
| --- | --- |
| **Cryptographically Secure OTP** | Generated with `crypto.randomInt(100000, 1000000)` — never `Math.random()`. |
| **Hashed OTP Storage** | Keyed HMAC-SHA256 bound to `${normalizedEmail}:${otp}` stored in separate `otpchallenges` collection; verified with `crypto.timingSafeEqual`. Plaintext OTPs are never stored in MongoDB or logged. |
| **Short Expiration + TTL Cleanup** | 5-minute expiry (`OTP_EXPIRY_MINUTES=5`) enforced in application logic and cleaned automatically via MongoDB TTL index (`expireAfterSeconds: 0`). |
| **Single-Use & Concurrency Safety** | `verifyEmailOtp` atomically sets `consumedAt` via `findOneAndUpdate({ _id, consumedAt: null, invalidatedAt: null, expiresAt: { $gt: now }, attempts: { $lt: maxAttempts } })`. Simultaneous verification requests can never both succeed. |
| **Single Active Challenge** | Prior unconsumed challenges are invalidated before creating a new one, reinforced by partial unique index `uniq_active_otp_per_email`. |
| **Brute-Force Protection** | Maximum 5 incorrect attempts (`OTP_MAX_ATTEMPTS=5`) atomically incremented; 5th failure invalidates the challenge and returns `429`. |
| **Resend Cooldown & Rate Limiting** | 60-second per-email resend cooldown (`OTP_RESEND_COOLDOWN_SECONDS=60`) plus `express-rate-limit` middleware by IP (10/15m), normalized email (5/15m), and IP+email on verify (15/15m). |
| **Anti-Enumeration** | `POST /api/user/request-otp` returns the identical generic `200` message regardless of whether the email belongs to a new guest, existing customer, suspended user, or administrator. |
| **Admin RBAC Isolation** | OTP registration always assigns `role: 'customer'`. Admin emails never receive OTP challenges and are explicitly blocked (`403`) in `verifyEmailOtp`, ensuring admin accounts are never downgraded or hijacked via OTP. |
| **Strict Ownership / IDOR Prevention** | All customer profile and data APIs (`/profile`, `/orders`, `/orders/:id`, `/reservations`, `/stay-inquiries`, `/event-inquiries`, `/history`) query strictly by `req.user.id` from the verified JWT. |
| **Session Security** | Reuses existing JWT access tokens (`jti` revocation via `revokedTokenModel`, `tokenVersion` global invalidation) and atomic refresh-token rotation (`refreshAccessToken`). |
| **Zero Secret / OTP Leakage** | `RESEND_API_KEY` exists only in backend environment variables (gitignored `.env.local` locally; Render secrets in production). OTPs are never written to application logs or public API responses. |

---

## 2. Prototype Mode Safety
- `PROTOTYPE_MODE=true` remains the fail-safe default, routing OTP emails to an in-memory mock store so no real customer emails are sent prior to management approval.
- The local-dev-only OTP helper (`GET /api/user/dev/last-otp`) is strictly disabled in production (`NODE_ENV === 'production'` always returns `404`) and requires explicit opt-in (`ENABLE_LOCAL_DEV_OTP_RETRIEVAL=true`) during local development/E2E runs.
