# Brevo Email Infrastructure Migration Report

> **Status:** Codebase migration complete and verified with mocked automated tests. **Live email delivery is NOT yet verified** pending manual Brevo account/sender verification, Supabase Custom SMTP update, and Render environment configuration.  
> **Safety State:** `PROTOTYPE_MODE=true` preserved. Zero live emails or OTPs sent. Zero secrets committed.

---

## 1. Old vs. New Email Architecture

| Layer | Old Architecture (Resend) | New Architecture (Brevo) |
|---|---|---|
| **Backend Transactional API** | `resend` SDK (`resend@6.41.0`) + `nodemailer` SMTP fallback directly inside `notificationService.js` | Dedicated [`backend/services/email/brevoProvider.js`](../backend/services/email/brevoProvider.js) calling official Brevo v3 REST API (`https://api.brevo.com/v3/smtp/email`) via Node 20 `fetch` + `AbortController` timeout |
| **Backend Orchestration** | `backend/services/notificationService.js` (HTML-only, Resend + SMTP) | `backend/services/notificationService.js` (Brevo sole live provider, HTML + plain-text `textContent`, `providerMessageId` capture & best-effort DB diagnostic persistence, `dedupKey` suppression, non-throwing) |
| **Prototype Safety** | `activeProvider: 'prototype-preview'` when `PROTOTYPE_MODE=true` | Preserved: `activeProvider: 'prototype-preview'`, `allowLiveDelivery: false`, `configuredProvider: 'brevo'` |
| **Customer & Admin Auth OTP** | Supabase Auth (`signInWithOtp` / `verifyOtp`, 8-digit OTP) via Resend Custom SMTP | Supabase Auth unchanged (`signInWithOtp` / `verifyOtp`, 8-digit OTP, `shouldCreateUser: false` for admin, server-side `admin_users` check) — configured via **Brevo Custom SMTP** in Supabase Dashboard |
| **Backend Env Vars** | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SMTP_*` | `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, `BREVO_TIMEOUT_MS`, `ADMIN_NOTIFICATION_EMAIL` |
| **Log Secret Redaction** | `resend_api_key` | `brevo_api_key`, `brevo_smtp_key`, `api-key`, `apikey`, `smtp_pass` |

---

## 2. Files Created, Changed, and Deleted

### Created
- `backend/services/email/brevoProvider.js` — Isolated Brevo transactional email provider (API key & sender validation, `AbortController` timeout, HTML + plain-text payload, `messageId` parsing, sanitized errors).
- `backend/tests/brevo-integration.test.js` — Comprehensive mocked unit test suite covering all 16 required scenarios (zero live Brevo calls).
- `docs/BREVO_MIGRATION_AUDIT.md` — Phase 1 repository audit.
- `docs/BREVO_EMAIL_SETUP_GUIDE.md` — End-to-end Brevo API, Brevo SMTP, Supabase Auth SMTP, and Render setup & troubleshooting guide.
- `docs/BREVO_MIGRATION_REPORT.md` — This migration summary report.
- `docs/BREVO_MANUAL_CONFIGURATION_CHECKLIST.md` — Step-by-step operational sign-off checklist.

### Changed
- `backend/services/notificationService.js` — Migrated exclusively to `brevoProvider.js`, added plain-text (`htmlToPlainText`), expanded templates (`table_reservation`, `table_reservation_status`, `table_reservation_cancelled`, `order_paid`, `event_inquiry`, `event_inquiry_status`, `contact_message`), added non-blocking diagnostic persistence (`providerMessageId`), strengthened admin alert secret stripping.
- `backend/config/prototypeConfig.js` — Updated `notifications.mode` to `'brevo'` and `emailOtp.deliveryMode` to `'supabase_auth_brevo_smtp'`.
- `backend/utils/logger.js` — Replaced `resend_api_key` with `brevo_api_key`, `brevo_smtp_key`, and `api-key` in `REDACTED_KEYS`.
- `backend/prisma/schema.prisma` — Updated `Notification.provider` default from `"resend"` to `"brevo"`.
- `backend/package.json` & `backend/package-lock.json` — Uninstalled `resend` and `nodemailer`.
- `backend/.env.example` — Replaced Resend & SMTP fallback vars with Brevo env vars.
- `render.yaml` — Replaced `RESEND_API_KEY` / `RESEND_FROM_EMAIL` with `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`.
- `admin/src/lib/otpRateLimit.js` — Updated SMTP error guidance from `Supabase Custom SMTP / Resend status` to `Supabase Custom SMTP / Brevo status`.
- `README.md` — Updated architecture, prerequisites, env examples, and directory notes from Resend to Brevo + Supabase Auth.

### Deleted
- `backend/tests/resend-integration.test.js`
- `RESEND_SETUP_GUIDE.md`
- `RESEND_EMAIL_INTEGRATION_REPORT.md`

---

## 3. Resend Reference Verification

A full `git grep -in "resend"` across `backend/`, `frontend/src/`, `admin/src/`, `render.yaml`, and `README.md` confirmed:
- **Zero** Resend SDK imports, API calls, or environment variables remain in active code or config.
- Remaining matches are only:
  1. UI button/cooldown labels using the English verb `"Resend OTP"` (`LoginPopup.jsx`, `AdminLogin.jsx`, `otpRateLimit.js`, and their unit tests).
  2. The immutable historical initial Prisma SQL migration (`backend/prisma/migrations/20261225000000_init/migration.sql:411`), which must remain untouched.

---

## 4. Remaining External Blockers (Manual Actions Required)

Live email delivery is **not yet verified** until the following manual steps are completed:
1. Verify a sender email/domain in **Brevo Dashboard** and generate separate **Brevo API Key** and **Brevo SMTP Key**.
2. Configure **Supabase Dashboard → Authentication → SMTP Settings** with `smtp-relay.brevo.com:587` and the Brevo **SMTP Key**, and confirm the Email OTP template uses `{{ .Token }}`.
3. Update **Render Dashboard** environment variables with `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, and `ADMIN_NOTIFICATION_EMAIL` (and delete old `RESEND_*` vars).
4. Execute one controlled live 8-digit OTP test on both Customer and Admin apps.
