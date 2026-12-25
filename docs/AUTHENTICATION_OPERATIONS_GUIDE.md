# Authentication Operations Guide — The Utopia Resort & Restaurant

## 1. Resend Sender Domain Verification (Manual Dashboard Steps)

Current read-only status (2026-12-25): **1 domain added, 0 verified (`VERIFIED_COUNT=0`).**

1. Sign in to **Resend Dashboard → Domains** and open the added domain.
2. Add the **exact** SPF, DKIM, and (optional) DMARC DNS records shown by Resend at your domain registrar — do not copy records from third-party examples.
3. Click **Verify DNS Records** in Resend until status changes to **Verified**.

## 2. Supabase Custom SMTP Settings

In **Supabase Dashboard → Authentication → SMTP Settings**:
- Enable **Custom SMTP**.
- Use Resend's official SMTP host (`smtp.resend.com`), port (`465` SSL or `587` TLS), username (`resend`), and your backend Resend API key as password.
- Set **Sender Email** to an address on the **verified** Resend domain (matching `RESEND_FROM_EMAIL` in Render).
- Never copy SMTP credentials into `frontend/.env`, `admin/.env`, or Vercel `VITE_*` vars.

## 3. Supabase Auth Rate Limits & Redirect URLs

In **Supabase Dashboard → Authentication → Rate Limits**:
- Keep **OTP resend cooldown** at `60` seconds (matches frontend countdown).
- Keep per-IP token/request rate limits enabled.
- Adjust hourly email send limit only after Custom SMTP with a verified domain is active.

## 4. Admin Provisioning & Revocation

- Admin access is governed strictly by the `admin_users` table (and optional `ADMIN_EMAIL` env var).
- Admin login uses `shouldCreateUser: false`: staff must already exist in Supabase Auth AND have an active `admin_users` row.
- To revoke an admin immediately, set `is_active = false` in `admin_users` and sign them out.

## 5. Monitoring & Troubleshooting

- **Error `over_email_send_rate_limit`:** Hourly project email quota reached — wait for window reset or confirm Custom SMTP is active.
- **Error `over_request_rate_limit`:** Per-IP flood protection — wait 60s; never spam resend.
- **Error `PGRST125`:** Confirm `VITE_SUPABASE_URL` on Vercel is the bare origin (`https://<project>.supabase.co`, no `/rest/v1/` path).
- **Resend Bounces / Rejections:** Monitor **Resend Dashboard → Emails / Logs** after launch.
