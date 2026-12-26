# Brevo Manual Configuration Checklist

Complete each section in order before declaring live email delivery verified.

---

## A. Brevo Dashboard (https://www.brevo.com)

- [ ] Account created and **Transactional Email** activated.
- [ ] Sender email added under **Senders, Domains & Dedicated IPs → Senders** (`The Utopia Resort` + verified sender email) and confirmed via verification link.
- [ ] *(Production required)* Official resort sending domain authenticated with Brevo **DKIM**, **DMARC**, and **SPF** DNS records.
- [ ] **Brevo API Key** (`xkeysib-...`) generated under **SMTP & API → API Keys** for the Render backend (`BREVO_API_KEY`).
- [ ] **Brevo SMTP Key** (`xsmtpsib-...`) generated under **SMTP & API → SMTP** for Supabase Auth Custom SMTP (kept strictly separate from the API Key).

---

## B. Supabase Dashboard (Project `crnlpxdteybsqguhjrxt`)

- [ ] Navigate to **Authentication → SMTP Settings** and enable **Custom SMTP**.
- [ ] Set **Host:** `smtp-relay.brevo.com` and **Port:** `587`.
- [ ] Set **Username:** Brevo SMTP Login (from **SMTP & API → SMTP**).
- [ ] Set **Password:** Brevo **SMTP Key** (`xsmtpsib-...`) — *NOT* the API Key.
- [ ] Set **Sender email** to the Brevo-verified sender email and **Sender name** to `The Utopia Resort`.
- [ ] Set **Minimum interval per user** to `60` seconds.
- [ ] Navigate to **Authentication → Email Templates → Magic Link** and verify the template uses **`{{ .Token }}`** (8-digit OTP code) rather than `{{ .ConfirmationURL }}`.
- [ ] Save all Supabase Auth changes.

---

## C. Render Dashboard (Service `utopia-resort-api`)

- [ ] Delete obsolete `RESEND_API_KEY`.
- [ ] Delete obsolete `RESEND_FROM_EMAIL`.
- [ ] Add `EMAIL_PROVIDER=brevo`.
- [ ] Add `BREVO_API_KEY=<your xkeysib-... key>`.
- [ ] Add `BREVO_SENDER_NAME=The Utopia Resort`.
- [ ] Add `BREVO_SENDER_EMAIL=<your Brevo-verified sender email>`.
- [ ] Verify `ADMIN_NOTIFICATION_EMAIL` is set to the approved admin/concierge email.
- [ ] Keep `PROTOTYPE_MODE=true` until resort management approves live launch.
- [ ] Redeploy backend and check `GET https://restaurant-the-utopia-resort.onrender.com/api/auth/supabase/status`:
  - `emailNotifications.configuredProvider === "brevo"`
  - `emailNotifications.activeProvider === "prototype-preview"` (while `PROTOTYPE_MODE=true`)
  - `emailNotifications.brevoConfigured === true`
  - `emailNotifications.senderConfigured === true`

---

## D. Controlled Live Verification (Post-Setup Only)

- [ ] Customer OTP login tested once on `https://the-utopia-resort-restaurant.vercel.app/` (8-digit OTP received via Brevo SMTP, verified, session persists).
- [ ] Admin OTP login tested once on `https://admin-restaurant-the-utopia-resort.vercel.app/` (8-digit OTP received via Brevo SMTP, `admin_users` verified, non-admin rejected).
- [ ] *(Only when explicitly testing live transactional mode with `PROTOTYPE_MODE=false`)* Verify Brevo **Transactional → Logs** shows `201` delivery with `messageId` and PostgreSQL `notifications` table records `provider='brevo'` and `provider_message_id`.
