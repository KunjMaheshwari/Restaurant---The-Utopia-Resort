# Brevo Email Infrastructure Setup Guide — The Utopia Resort & Restaurant

> **Critical Credential Separation:** Brevo issues **two completely different credentials**. Never interchange them:
> - **A. Brevo API Key (`xkeysib-...`)** → Used **only** by the Render backend (`BREVO_API_KEY`) to call `https://api.brevo.com/v3/smtp/email` for transactional notifications (orders, reservations, room bookings, admin alerts).
> - **B. Brevo SMTP Key (`xsmtpsib-...`)** → Used **only** inside **Supabase Dashboard → Authentication → SMTP Settings** so Supabase Auth can deliver 8-digit Customer & Admin Email OTPs.

---

## 1. Create a Brevo Account & Activate Transactional Email

1. Sign up or log in at https://www.brevo.com.
2. Complete account profile verification and ensure **Transactional Email** is activated in your Brevo dashboard (under **Transactional → Settings**).
3. Confirm your daily/hourly sending quota in Brevo (new accounts start with a default free/starter quota and may require Brevo account review for higher volume).

---

## 2. Verify Sender Email & Sending Domain

> **Do not invent or use an unverified sender address.** Brevo rejects or flags messages sent from unverified domains/addresses.

1. In Brevo Dashboard, go to **Senders, Domains & Dedicated IPs**:
   - **Recommended for Production (Domain Authentication):**
     1. Go to **Domains → Add a domain** and enter your official resort domain (e.g., your approved domain).
     2. Add the **Brevo DKIM** and **DMARC** (and SPF if prompted) DNS records at your DNS provider.
     3. Wait for DNS propagation and click **Authenticate this domain** until Brevo shows **Authenticated**.
   - **Initial Sender Setup (Single Sender Verification):**
     1. Go to **Senders → Add a sender**.
     2. Set **From Name:** `The Utopia Resort`.
     3. Set **From Email:** an email address you own and can verify (on your authenticated domain for production).
     4. Click the verification link sent by Brevo to that inbox.

---

## 3. Generate the Two Separate Brevo Credentials

### A. Generate the Brevo API Key (For Render Backend ONLY)
1. In Brevo Dashboard, go to **SMTP & API → API Keys**.
2. Click **Generate a new API key**.
3. Name it `utopia-resort-render-backend`.
4. Copy the generated key (`xkeysib-...`) immediately and store it securely in a password manager.
5. **Where it goes:** Render Dashboard (`BREVO_API_KEY`) and local `backend/.env` (`BREVO_API_KEY`). **Never** put this key in `frontend/`, `admin/`, or Git.

### B. Generate the Brevo SMTP Key (For Supabase Auth ONLY)
1. In Brevo Dashboard, go to **SMTP & API → SMTP**.
2. Note your **SMTP Server** (`smtp-relay.brevo.com`), **Port** (`587`), and **Login** (your Brevo SMTP login email/identifier shown on that page).
3. Click **Generate a new SMTP key**, name it `utopia-resort-supabase-auth-otp`, and copy the generated key (`xsmtpsib-...`).
4. **Where it goes:** **Supabase Dashboard → Authentication → SMTP Settings** only. **Never** put this key in `BREVO_API_KEY` on Render.

---

## 4. Configure Supabase Auth Custom SMTP (Manual Dashboard Action)

> **Important:** Updating `EMAIL_PROVIDER=brevo` on the Render backend does **not** change Supabase Auth SMTP. You must configure Supabase Auth separately in the Supabase Dashboard.

1. Open your Supabase project (`crnlpxdteybsqguhjrxt`) in **Supabase Dashboard**.
2. Go to **Authentication → SMTP Settings** (under **Notifications / Email**).
3. Enable **Custom SMTP** and enter:
   - **Sender email:** Your Brevo-verified sender email (e.g., same verified address as `BREVO_SENDER_EMAIL`).
   - **Sender name:** `The Utopia Resort`
   - **Host:** `smtp-relay.brevo.com`
   - **Port number:** `587`
   - **Username:** Your Brevo **SMTP Login** (from Brevo **SMTP & API → SMTP**).
   - **Password:** Your Brevo **SMTP Key** (`xsmtpsib-...`) — **NOT** the API Key.
   - **Minimum interval per user:** `60` seconds (matches the frontend 60s cooldown).
4. Click **Save**.

### Verify the Supabase OTP Email Template (Prevent Accidental Magic Links)
1. Go to **Authentication → Email Templates → Magic Link** (Supabase uses the Magic Link template for `signInWithOtp` when sending email OTPs).
2. Confirm the template body displays **`{{ .Token }}`** (the 8-digit OTP code) rather than only `{{ .ConfirmationURL }}`:
   ```html
   <h2>Your Utopia Resort Verification Code</h2>
   <p>Enter this 8-digit verification code to sign in:</p>
   <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px;">{{ .Token }}</p>
   <p>If you did not request this code, you can safely ignore this email.</p>
   ```
3. Confirm the **Confirm signup** template also uses `{{ .Token }}` if new customer signup verification is enabled.
4. Save the template.

---

## 5. Configure Render Backend Environment Variables

1. Open your Render web service (`utopia-resort-api`).
2. Go to **Environment**.
3. **Remove** obsolete Resend variables:
   - Delete `RESEND_API_KEY`
   - Delete `RESEND_FROM_EMAIL`
4. **Add / Update** Brevo variables:
   - `EMAIL_PROVIDER` = `brevo`
   - `BREVO_API_KEY` = *(your `xkeysib-...` Brevo API Key)*
   - `BREVO_SENDER_NAME` = `The Utopia Resort`
   - `BREVO_SENDER_EMAIL` = *(your Brevo-verified sender email)*
   - `BREVO_TIMEOUT_MS` = `10000` *(optional; defaults to `10000`)*
   - `ADMIN_NOTIFICATION_EMAIL` = *(your approved admin/concierge inbox)*
5. Keep `PROTOTYPE_MODE=true` until management approves live commercial launch.
6. Trigger a deploy and verify `GET https://restaurant-the-utopia-resort.onrender.com/api/auth/supabase/status` returns:
   - `emailNotifications.configuredProvider: "brevo"`
   - `emailNotifications.activeProvider: "prototype-preview"` (while `PROTOTYPE_MODE=true`)
   - `emailNotifications.otpProvider: "supabase_auth"`
   - `emailNotifications.brevoConfigured: true`
   - `emailNotifications.senderConfigured: true`

---

## 6. Controlled Testing Procedure (After Manual Setup)

### A. Test Customer OTP Delivery
1. Open `https://the-utopia-resort-restaurant.vercel.app/`.
2. Click **Sign In**, enter a test customer email you control, click **Send OTP** once (respect the 60s cooldown).
3. Confirm the email arrives via Brevo SMTP containing an **8-digit numeric code** (not a magic link).
4. Enter the 8-digit code and confirm sign-in, profile load, and session persistence across reload.

### B. Test Admin OTP Delivery
1. Open `https://admin-restaurant-the-utopia-resort.vercel.app/`.
2. Enter an email registered in both Supabase Auth and `admin_users`.
3. Click **Send Admin OTP**, confirm the 8-digit code arrives via Brevo SMTP, verify login, and confirm a non-admin email is rejected.

### C. Test Backend Transactional Notifications (Staging / Explicit Approval Only)
1. Only when ready for controlled live testing with `PROTOTYPE_MODE=false` (and official `RESORT_CONTACT_*` env vars configured per Phase 11 R-02 gate):
   - Submit one test table reservation, one test food order, and one test room booking request using an internal test email.
   - Check Brevo **Transactional → Logs** for the `201` delivery and corresponding `messageId`.
   - Confirm the PostgreSQL `notifications` table records `provider = 'brevo'`, `status = 'sent'`, and the `provider_message_id`.

---

## 7. Troubleshooting Common Errors

| Error / Symptom | Likely Cause | Fix |
|---|---|---|
| `Brevo API error (401): Key not found` | Wrong key or SMTP key pasted into `BREVO_API_KEY` | Generate/copy an **API Key** (`xkeysib-...`) from **SMTP & API → API Keys** and set `BREVO_API_KEY`. |
| `Brevo API error (400): Sender email is not verified` | `BREVO_SENDER_EMAIL` is not verified in Brevo | Verify the sender or domain in Brevo **Senders, Domains & Dedicated IPs**. |
| Supabase Auth returns `500` / SMTP auth failure on OTP | API key pasted into Supabase SMTP password, or wrong SMTP Login | Use the **SMTP Login** and **SMTP Key** (`xsmtpsib-...`) from Brevo **SMTP & API → SMTP** with host `smtp-relay.brevo.com` and port `587`. |
| OTP email arrives as a link instead of an 8-digit code | Supabase template uses `{{ .ConfirmationURL }}` | Update Supabase **Authentication → Email Templates → Magic Link** to display `{{ .Token }}`. |
| `activeProvider` stays `"prototype-preview"` | `PROTOTYPE_MODE=true` is active | Expected safe behavior in prototype mode. Only set `PROTOTYPE_MODE=false` after full launch approval. |
| `Brevo email request timed out` | Network delay or Brevo endpoint unreachable | Check Render outbound network / Brevo status page; `BREVO_TIMEOUT_MS` can be tuned up to `30000`. |
