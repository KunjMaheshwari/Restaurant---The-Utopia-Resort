# Final Security Audit Report

**Date**: 2026-11-29  
**Scope**: Backend API (`backend/`), Customer Website (`frontend/`), Admin Console (`admin/`), Git Repository & Environment Handling

---

## 1. Security Controls Verified

| Domain | Verification Result | Implementation Evidence |
| --- | --- | --- |
| **JWT & Session Revocation** | **PASSED** | `jti` per access token, `revokedTokenModel` TTL blacklist on logout, `tokenVersion` global session invalidation on password reset / change / account suspension (`middleware/auth.js`, `controllers/userController.js`). |
| **Refresh Token Rotation** | **PASSED** | SHA-256 hashed refresh tokens (`select: false`), max 5 active per user, atomic `$pull` rotation in `refreshAccessToken` preventing concurrent replay (`reliability.test.js`). |
| **Password & OTP Hashing** | **PASSED** | Passwords hashed with `bcrypt` (12 rounds in prod); 6-digit CSPRNG OTPs (`crypto.randomInt`) hashed with keyed HMAC-SHA256 bound to normalized email and verified with `crypto.timingSafeEqual` (`otpService.js`). |
| **OTP Brute-Force & Single-Use** | **PASSED** | 5-minute TTL index, max 5 failed attempts, 60s resend cooldown, atomic `consumedAt` single-use update, IP + email rate limiters (`otp.test.js`). |
| **Admin RBAC & Anti-Enumeration** | **PASSED** | `adminAuth` enforces `role === 'admin'`; customer tokens receive `403`; OTP endpoints never create/downgrade admin accounts and return generic `200` on `request-otp` (`otp.test.js`, `api.test.js`). |
| **CORS & Security Headers** | **PASSED** | `helmet()` (`crossOriginResourcePolicy: 'cross-origin'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options` in `vercel.json`, strict `ALLOWED_ORIGINS` allowlist in `app.js`. |
| **NoSQL Injection & XSS** | **PASSED** | Global `sanitizeRequest` strips `$`-prefixed keys and `__proto__`/`constructor` pollution (`middleware/sanitize.js`); `escapeHtml` escapes all dynamic values in notification HTML (`notificationService.js`); React JSX auto-escapes rendered text. |
| **File Upload Validation** | **PASSED** | Multer 5 MB size cap, single-file limit, strict `image/jpeg`, `image/png`, `image/webp` allowlist, UUID filenames, AND 12-byte binary magic-byte header verification (`verifyUploadedImage` in `middleware/upload.js`). |
| **Customer Data Isolation (IDOR)** | **PASSED** | All customer endpoints (`/profile`, `/orders`, `/orders/:id`, `/history`, `/reservations/my`, `/accommodation/inquiries/my`, `/events/inquiries/my`) filter by `req.user.id` (and `userId: null` only for unclaimed guest inquiries). Verified in `otp.test.js`. |
| **Payment State Integrity** | **PASSED** | Server-side authoritative pricing from `foodModel`; UPI QR orders initialize `payment: false, paymentStatus: 'submitted'`; partial unique index `uniq_active_upi_utr` blocks duplicate UTRs; atomic admin `verify`/`reject` blocks concurrent double-verification (`upi.test.js`). |
| **Secret & `.env` Hygiene** | **FIXED & PASSED** | Untracked legacy `backend/.env` from Git (`git rm --cached backend/.env`), added root & package `.gitignore` rules for `.env*`, verified zero Resend/JWT/DB secrets in tracked files or frontend bundles. |

---

## 2. Dependency Vulnerability Audit (`npm audit`)

`npm audit` and safe non-breaking `npm audit fix` were executed in `backend/`, `frontend/`, and `admin/`.

### Post-Remediation Vulnerability Classification

| Package Directory | Critical | High | Moderate | Low | Notes & Classification |
| --- | --- | --- | --- | --- | --- |
| **`frontend` (Production `--omit=dev`)** | **0** | **0** | 2 | 0 | Fixed 13 advisories (`axios`, `form-data`, `follow-redirects`, `postcss`, `rollup`, `flatted`, `js-yaml`, `minimatch`, `nanoid`, `source-map-js`). Remaining 2 moderate are `react-router` (`6.x` → `7.x` breaking major upgrade; mitigated because app uses static internal paths and no SSR hydration). |
| **`admin` (Production `--omit=dev`)** | **0** | **0** | 2 | 0 | Fixed 13 advisories; zero Critical/High production vulnerabilities. Same `react-router` v7 major boundary note. |
| **`backend` (Production `--omit=dev`)** | 1 | 1 | 0 | 0 | Transitive `tar` inside `@mapbox/node-pre-gyp` (install-time helper of `bcrypt@5.1.1`; never invoked at runtime and never processes untrusted archives). Upgrading `bcrypt` to `6.x` is a major native-addon change avoided per non-breaking policy. |
| **`frontend` / `admin` (Dev-only tools)** | 2 | 1 | 4 | 0 | Dev-test runner transitive deps (`tinypool` / `@vitest/mocker` / `esbuild` dev server inside `vitest@2` / `vite@5`); never shipped in `dist/` production bundles and require breaking `vitest@5` / `vite@8` upgrades. |
