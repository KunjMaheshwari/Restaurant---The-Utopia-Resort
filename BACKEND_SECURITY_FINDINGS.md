# BACKEND SECURITY FINDINGS — THE UTOPIA RESORT & RESTAURANT

**Phase**: Phase 2 — Security Validation & Hardening  
**Date**: November 2026

---

## Findings & Remediation Matrix

| ID | Severity | Category | Finding | Status | Verification |
|---|---|---|---|---|---|
| SEC-01 | **High** | File Upload | Multer only checked client-supplied `Content-Type` header (`file.mimetype`), allowing spoofed HTML/JS payloads named `.jpg` to be saved and served from `/images`. | **Fixed** | Added `verifyUploadedImage` magic-byte verification (`FF D8 FF`, `89 50 4E 47 0D 0A 1A 0A`, `RIFF....WEBP`) + immediate unlink on mismatch + `X-Content-Type-Options: nosniff`. Tested in `reliability.test.js`. |
| SEC-02 | **High** | Data Exposure / PII | `notificationService.js` logged raw `recipient` emails and raw `payload` objects (including `resetUrl` / `verifyUrl` tokens) in `mock-log` mode and admin alerts. | **Fixed** | Masked recipient emails (`a***@domain.com`), routed through structured `logger`, excluded `password_reset`/`email_verification` from admin alerts, and stripped `resetUrl`/`verifyUrl` from alert payloads. |
| SEC-03 | **High** | Auth / Session | Refresh token rotation was non-atomic, allowing concurrent replay of a single refresh token to mint multiple active sessions. | **Fixed** | Converted `refreshAccessToken` to atomic `findOneAndUpdate` `$pull` so a token can strictly be redeemed once. Verified with 4 concurrent requests (`1×200`, `3×401`). |
| SEC-04 | **Medium** | Session Revocation | Frontend (`StoreContext.jsx`) and Admin (`AdminAuthContext.jsx`) `logout()` only cleared `localStorage` without calling `POST /api/user/logout`, leaving logged-out JWTs valid until natural expiry. | **Fixed** | Wired both `logout()` handlers to call `POST /api/user/logout` with the active token before clearing local storage. |
| SEC-05 | **Medium** | Supply Chain | `npm audit --omit=dev` flagged a build-time transitive `tar` advisory via `@mapbox/node-pre-gyp` in `bcrypt@5.1.1` (10 other runtime advisories in `mongoose`, `express`, `proxy-addr`, `validator`, etc. were already patched in Phase 1). | **Open (Accepted for now)** | Not executed in Express runtime. Recommended future maintenance: upgrade to `bcrypt@6` or `bcryptjs`. |
| SEC-06 | **Low** | Token Storage (Client) | Customer and admin SPAs store JWTs in `localStorage` (standard for current cross-origin Vercel→Render SPA architecture). | **Informational** | Mitigated by strict CSP/XSS hygiene, `helmet`, `nosniff`, and server-side JWT `jti` revocation on logout. Migrating to `HttpOnly` SameSite cookies requires custom shared parent domain. |

---

## Verified Security Controls
- **Access Control & Tenant Isolation**: Verified in `auth.test.js` and `reliability.test.js` that Customer B receives `403` when attempting to read or cancel Customer A's orders or reservations, and `GET /api/user/history` / `/my` endpoints return strictly scoped data.
- **Token Expiration & Revocation**: Verified expired JWT (`401`), expired password reset token (`400`), expired email verification token (`400`), single-session logout `jti` revocation (`401`), `logout-all` `tokenVersion` revocation (`401`), and suspended account blocking (`403`).
- **Privilege Escalation Prevention**: Verified `POST /api/user/register` ignores client `role: 'admin'`, customer login to `/api/user/admin/login` returns `403`, and customer calls to `/api/admin/*` return `403`.
- **Injection & Transport Hardening**: Verified recursive NoSQL (`$ne`, `.`) and prototype-pollution (`__proto__`) sanitization, CORS disallowed origin `403`, and sanitized `500` error responses without stack leaks.
