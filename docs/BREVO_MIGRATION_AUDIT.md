# Brevo Email Infrastructure Migration Audit

> **Scope:** Complete audit of all Resend, SMTP, Supabase Auth OTP, and transactional notification integrations across `backend/`, `frontend/`, `admin/`, `render.yaml`, and documentation.  
> **Safety State:** `PROTOTYPE_MODE=true` preserved; no live emails or OTPs sent; no production database records modified.

---

## 1. Current Email Architecture (Pre-Migration)

The platform currently uses two distinct email paths:

1. **Authentication OTP Emails (Customer & Admin):**
   - Managed exclusively by **Supabase Auth** (`signInWithOtp` + `verifyOtp` with `type: 'email'` and 8-digit OTP codes).
   - Customer login (`frontend/src/components/LoginPopup/LoginPopup.jsx`) uses `shouldCreateUser: true`.
   - Admin login (`admin/src/context/AdminAuthContext.jsx`) uses `shouldCreateUser: false` plus server-side `admin_users` role verification.
   - Supabase Auth currently relies on **Resend Custom SMTP** configured externally in the Supabase Dashboard. Changing backend environment variables does **not** change Supabase Auth SMTP.
2. **Backend Transactional Notifications:**
   - Routed centrally through [`backend/services/notificationService.js`](../backend/services/notificationService.js) via `dispatchNotification()`.
   - Currently imports `Resend` (`resend@6.41.0`) directly and falls back to `nodemailer` (`nodemailer@10.6.1`) SMTP.
   - When `PROTOTYPE_MODE=true` (current default), `activeProvider` is `'prototype-preview'` and no live emails are sent.
   - Status metadata is exposed without secrets via `GET /api/auth/supabase/status` (`backend/controllers/supabaseAuthController.js`).

---

## 2. Complete Inventory of Resend & Email References

### Active Code & Configuration

| File | Current Usage | Migration Action |
|---|---|---|
| `backend/package.json` | Dependencies: `resend` (`^6.41.0`), `nodemailer` (`^10.6.1`) | Uninstall `resend` and unused `nodemailer`; use native Node 20 `fetch` against official Brevo v3 API (`https://api.brevo.com/v3/smtp/email`) |
| `backend/services/notificationService.js` | Direct `Resend` SDK calls, `nodemailer` fallback, `setNotificationResendOverride`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, HTML-only templates | Refactor to delegate live delivery to dedicated `backend/services/email/brevoProvider.js`; add plain-text (`textContent`) alongside HTML; store `providerMessageId` and operational status |
| `backend/config/prototypeConfig.js` | `notifications.mode: 'smtp'`, `emailOtp.deliveryMode: 'resend'`, `allowLiveResend` | Update to `notifications.mode: 'brevo'`, `emailOtp.deliveryMode: 'supabase_auth_brevo_smtp'`, `allowLiveEmail` |
| `backend/utils/logger.js` | `REDACTED_KEYS` contains `'resend_api_key'` | Replace with `'brevo_api_key'`, `'brevo_smtp_key'`, `'api-key'` (retaining `'apikey'` and `'smtp_pass'`) |
| `backend/prisma/schema.prisma` | `Notification.provider @default("resend")` | Update schema default to `@default("brevo")` (no destructive DB migration executed; historical migration file kept immutable) |
| `backend/.env.example` | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SMTP_*` (`smtp.resend.com`) | Replace with `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, `ADMIN_NOTIFICATION_EMAIL` |
| `render.yaml` | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Replace with `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, `ADMIN_NOTIFICATION_EMAIL` |
| `admin/src/lib/otpRateLimit.js` | Line 81 error text mentions `Supabase Custom SMTP / Resend status` | Update message to `Supabase Custom SMTP / Brevo status` |
| `backend/tests/resend-integration.test.js` | Resend-specific mocked unit tests | Replace with comprehensive `backend/tests/brevo-integration.test.js` |
| `README.md` | References Resend SDK & env vars | Update to Brevo + Supabase Auth architecture |
| `RESEND_SETUP_GUIDE.md`, `RESEND_EMAIL_INTEGRATION_REPORT.md` | Obsolete Resend-specific root docs | Delete and replace with `docs/BREVO_EMAIL_SETUP_GUIDE.md`, `docs/BREVO_MIGRATION_REPORT.md`, and `docs/BREVO_MANUAL_CONFIGURATION_CHECKLIST.md` |

### All Backend Transactional Notification Callers (Verified Centralized)

Every controller and service already calls `dispatchNotification()` — zero controllers import Resend directly:

| Module | File | Notification Types |
|---|---|---|
| Table Reservations | `backend/controllers/reservationController.js` | `table_reservation`, `table_reservation_cancelled`, `table_reservation_status` |
| Restaurant Orders & UPI | `backend/controllers/orderController.js` | `order_confirmation`, `upi_order_submitted`, `upi_payment_verified`, `upi_payment_rejected`, `order_cancelled`, `order_status_update` |
| Order Payments | `backend/services/orderService.js` | `order_paid` |
| Room Bookings | `backend/src/modules/roomBookings/roomBooking.service.js` | `room_booking_received`, `room_booking_status`, `room_booking_payment` |
| Weddings & Events | `backend/controllers/eventController.js` | `event_inquiry`, `event_inquiry_status` |
| Contact Desk | `backend/controllers/contactController.js` | `contact_message` |
| Status Endpoint | `backend/controllers/supabaseAuthController.js` | `getNotificationProviderStatus()` (non-secret telemetry) |

### Frontend & Admin Authentication (Verified Unchanged in Architecture)

- `frontend/src/components/LoginPopup/LoginPopup.jsx`: Calls `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })` and `supabase.auth.verifyOtp({ email, token, type: 'email' })` with 8-digit OTP validation, `useRef` double-click guard, and 60-second cooldown. *(Note: UI word "Resend OTP" refers to re-sending a code, not the Resend vendor.)*
- `admin/src/context/AdminAuthContext.jsx`: Calls `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })` and `supabase.auth.verifyOtp({ email, token, type: 'email' })`, followed by backend `GET /api/auth/supabase/admin/verify`.
- Neither frontend contains any backend email API keys or SMTP credentials.

---

## 3. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Confusing Brevo **API Key** (`xkeysib-...`) with Brevo **SMTP Key** (`xsmtpsib-...`) | High | Document strict separation: API Key is for Render backend (`BREVO_API_KEY`); SMTP Key is exclusively for Supabase Auth Custom SMTP. |
| Changing backend `EMAIL_PROVIDER=brevo` without updating Supabase Dashboard SMTP | High | Explicitly document manual Supabase Dashboard SMTP configuration and keep live delivery unverified until manual setup is completed. |
| Supabase Auth email template sending a Magic Link (`{{ .ConfirmationURL }}`) instead of 8-digit OTP (`{{ .Token }}`) | High | Include explicit Supabase Email Template verification step in setup guide & checklist. |
| Email delivery failures rolling back valid orders/bookings or causing duplicates | Medium | Keep PostgreSQL as sole source of truth, preserve non-throwing `dispatchNotification`, add timeout (`AbortController`) + retry + `dedupKey` suppression. |
| Accidental live emails while in prototype mode | High | Keep `PROTOTYPE_MODE=true` as default; enforce `activeProvider='prototype-preview'` unless `PROTOTYPE_MODE=false`. |
| Unverified sender address rejected by Brevo | Medium | Validate `BREVO_SENDER_EMAIL` format and reject demo/placeholder domains (`example.com`) before live dispatch; never invent a real sender email. |

---

## 4. Migration Strategy

1. Create isolated Brevo provider module: `backend/services/email/brevoProvider.js` using official Brevo Transactional Email REST API (`POST https://api.brevo.com/v3/smtp/email`) with timeouts, sender validation, HTML + plain-text payload, and `messageId` extraction.
2. Refactor `backend/services/notificationService.js` to use `brevoProvider.js` exclusively for live delivery, preserve `prototype-preview` mode, add plain-text generation, add reservation/event/contact templates, persist `providerMessageId` (best-effort when Prisma is active), and preserve admin alert routing and deduplication.
3. Update `prototypeConfig.js`, `logger.js`, `schema.prisma`, `backend/.env.example`, `render.yaml`, `admin/src/lib/otpRateLimit.js`, and `README.md`.
4. Uninstall `resend` and `nodemailer` from `backend/package.json` and delete obsolete Resend docs & test file.
5. Add comprehensive mocked unit tests in `backend/tests/brevo-integration.test.js` covering all 16 required test scenarios.
6. Document complete manual Brevo, Supabase SMTP, and Render setup steps without claiming live delivery works before manual configuration is verified.

---

## 5. Manual Dashboard Actions Required (External — Not Automated)

1. **Brevo Dashboard:** Create/activate transactional email account, verify sender email/domain, generate a **Brevo API Key** (for Render backend) and a separate **Brevo SMTP Key** (for Supabase Auth).
2. **Supabase Dashboard:** Configure Custom SMTP (`smtp-relay.brevo.com`, port `587`, Brevo SMTP login + SMTP key, verified sender) and verify Email OTP template uses `{{ .Token }}` (8-digit code) rather than `{{ .ConfirmationURL }}`.
3. **Render Dashboard:** Remove `RESEND_API_KEY` / `RESEND_FROM_EMAIL`; add `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `BREVO_SENDER_NAME`, `BREVO_SENDER_EMAIL`, and `ADMIN_NOTIFICATION_EMAIL`.
