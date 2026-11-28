# Resend Setup Guide — Transactional Email OTP

This guide explains how to configure Resend for **The Utopia Resort & Restaurant** backend Email OTP authentication.

---

## 1. Required Backend Environment Variables

Configure these variables **only on the backend** (e.g., Render Environment Variables for production, or gitignored `backend/.env.local` for local testing). **Never** expose `RESEND_API_KEY` in `frontend/` or `admin/`.

```env
RESEND_API_KEY=re_your_api_key_here
RESEND_FROM_EMAIL="THE UTOPIA RESORT <no-reply@theutopiaresort.com>"
OTP_EXPIRY_MINUTES=5
OTP_MAX_ATTEMPTS=5
OTP_RESEND_COOLDOWN_SECONDS=60
```

---

## 2. Domain Verification in Resend (Required Before Production)

1. Sign in to the [Resend Dashboard](https://resend.com/domains) and add the resort's official domain (e.g., `theutopiaresort.com`).
2. Add the DNS records provided by Resend (SPF, DKIM, and DMARC) to the domain registrar.
3. Wait until Resend shows the domain status as **Verified**.
4. Set `RESEND_FROM_EMAIL` to an address on that verified domain (for example, `THE UTOPIA RESORT <no-reply@theutopiaresort.com>`).
5. Generate a dedicated production API key with **Sending access** only and store it in Render's secret environment variables as `RESEND_API_KEY`.

> **Note**: While using Resend's sandbox sender (`onboarding@resend.dev`), Resend only allows sending to the Resend account owner's own verified email address. Real customer email delivery requires a verified custom domain.

---

## 3. Enabling Live Resend Delivery

By default, the backend runs with `PROTOTYPE_MODE=true`, which uses a safe in-memory mock delivery store and does **not** send real emails.

To activate live Resend OTP delivery after resort management approval:
1. Verify the sender domain in Resend.
2. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` on the backend host (Render).
3. Set `PROTOTYPE_MODE=false` on the backend.
4. Perform a live end-to-end test using a real inbox (`POST /api/user/request-otp` → receive branded OTP email → `POST /api/user/verify-otp` → `GET /api/user/profile`).
5. Never use `.example.com` addresses as evidence of live email delivery.

---

## 4. Provider Failure Handling

If Resend returns an error or is unreachable when `PROTOTYPE_MODE=false`:
- The backend removes the newly created OTP challenge so the customer is not locked behind the 60-second resend cooldown.
- The API returns HTTP `503 Service Unavailable` with a generic, user-friendly message without exposing API keys, provider payloads, or OTP values.
