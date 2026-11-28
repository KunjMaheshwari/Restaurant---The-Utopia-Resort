# BACKEND SECURITY FINDINGS — THE UTOPIA RESORT & RESTAURANT

**Phases Covered**: Phase 2 & Phase 3 Security Audits  
**Date**: November 2026

---

## Findings & Remediation Matrix

| ID | Severity | Component | Evidence | Security Impact | Fix Applied / Recommended | Verification |
|---|---|---|---|---|---|---|
| SEC-01 | **High** | `backend/middleware/upload.js`, `foodRoute.js`, `app.js` | Multer checked only client `Content-Type` header (`file.mimetype`). | Spoofed HTML/JS files named `.jpg` could be uploaded and served under `/images`. | Added binary magic-byte validation (`verifyUploadedImage`) for JPEG/PNG/WebP + immediate unlink + `X-Content-Type-Options: nosniff`. | `tests/reliability.test.js` |
| SEC-02 | **High** | `backend/services/notificationService.js` | Raw recipient emails and `payload` (containing `resetUrl`/`verifyUrl`) were logged in `mock-log` and admin alerts. | Exposure of PII and account-takeover reset/verification tokens in logs/admin email. | Masked recipient emails (`a***@domain.com`), routed through redacting `logger`, excluded reset/verify types from admin alerts, and stripped token URLs. | `tests/reliability.test.js` + code audit |
| SEC-03 | **High** | `backend/controllers/userController.js` | Non-atomic refresh-token rotation allowed concurrent replay of a single token. | Stolen/replayed refresh token could mint multiple concurrent access sessions. | Replaced with atomic `findOneAndUpdate` `$pull` on `{ tokenHash, expiresAt }`. | `tests/reliability.test.js` (4 concurrent requests → `1×200`, `3×401`) |
| SEC-04 | **High** | `backend/services/orderService.js`, `orderController.js` | Stripe `/verify` and webhook handler did not verify `session.amount_total` or `session.currency`, and `/verify` used non-atomic `.save()`. | Amount/currency mismatch could falsely mark orders paid; race with webhook could trigger duplicate receipts. | Added strict `amount_total` and `currency` checks in both handlers + atomic `findOneAndUpdate` in `verifyOrder`. | `tests/reliability.test.js` |
| SEC-05 | **High** | `backend/services/notificationService.js` | `renderHeritageEmail` interpolated user-controlled `subject`/`eventType` and `payload` directly into HTML. | HTML/XSS injection in outgoing customer and admin emails. | Added `escapeHtml()` and escaped all dynamic values in email templates. | `tests/reliability.test.js` |
| SEC-06 | **Medium** | `frontend/StoreContext.jsx`, `admin/AdminAuthContext.jsx` | Client `logout()` only cleared `localStorage` without calling `POST /api/user/logout`. | Logged-out JWTs remained accepted by the backend until natural expiry. | Wired both `logout()` handlers to invoke `POST /api/user/logout` before clearing local storage. | `frontend`/`admin` tests + `auth.test.js` |
| SEC-07 | **Medium** | `backend/package.json` (`bcrypt@5.1.1`) | `npm audit --omit=dev` reports build-time transitive `tar` advisory via `@mapbox/node-pre-gyp` (10 runtime advisories already patched). | Build-time native addon installer advisory (unused at runtime). | Open (documented). Recommended future maintenance: upgrade to `bcrypt@6` or `bcryptjs`. | `npm audit --omit=dev` |
| SEC-08 | **Low** | `frontend/`, `admin/` | JWTs stored in `localStorage` for cross-origin Vercel → Render SPA architecture. | Standard SPA trade-off if XSS occurs. | Mitigated via `helmet`, `nosniff`, React auto-escaping, and server-side JWT `jti` revocation. | Code review |
