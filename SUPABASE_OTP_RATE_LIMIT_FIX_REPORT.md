# Supabase Email OTP Rate-Limit Fix Report

**Date:** 2026-12-25  
**Scope:** Customer (`frontend/`) and Admin (`admin/`) authentication flows  
**Status:** Frontend protections implemented, tested, built, and pushed to `origin/master`. Live production email delivery still requires owner verification against the Supabase project.

## 1. Root Cause Analysis

Auditing both applications and the Supabase Auth error model identified the following issues:

1. **Duplicate in-flight requests on rapid double-click (confirmed):** Both `LoginPopup.jsx` and `AdminLogin.jsx` only guarded OTP submission with React state (`isSubmitting`). Because React state updates are asynchronous, two rapid clicks or form submits before re-render could invoke `supabase.auth.signInWithOtp()` twice.
2. **Ephemeral cooldown state (confirmed):** The 60-second resend cooldown lived only in React component state (`useState`). Closing the modal, remounting, refreshing the page, or switching views reset the timer to `0`, letting users repeatedly hit Supabase Auth rate limits.
3. **Undifferentiated Supabase error handling (confirmed):** Raw `error.message` strings were shown directly without distinguishing:
   - `over_email_send_rate_limit` (project-wide hourly email sending limit)
   - `over_request_rate_limit` (per-IP / global request rate limit, HTTP `429`)
   - Per-user OTP cooldown (`"For security purposes, you can only request this after X seconds."`)
   - SMTP / email provider failures (`unexpected_failure`, `"Error sending..."`, HTTP `5xx`)
   - In `AdminAuthContext.jsx`, `requestAdminOtp()` discarded `error.code` and `error.status`.
4. **Shared project-level limits (architectural):** Both Customer (`frontend/`) and Admin (`admin/`) share the same Supabase Auth project (`https://crnlpxdteybsqguhjrxt.supabase.co`), so they consume the same project-wide hourly email send quota and SMTP provider quota.
5. **No automatic mount-triggered or retry-loop requests:** Verified via codebase search that neither app calls `signInWithOtp()` inside a `useEffect`, and neither automatically retries failed OTP requests.
6. **Interval churn:** Cooldown `useEffect` hooks depended on the changing second counter, tearing down and recreating `setInterval` every second. Replaced with a stable deadline-based countdown.

## 2. Changes Made

### Shared per-app rate-limit helpers
- `frontend/src/lib/otpRateLimit.js` (new)
- `admin/src/lib/otpRateLimit.js` (new)
  - `OTP_COOLDOWN_SECONDS = 60`
  - `classifyOtpError(error)` distinguishing `user_cooldown` (with parsed `retryAfterSeconds`), `over_email_send_rate_limit`, `over_request_rate_limit`, `smtp_error`, and generic fallback without exposing secrets.
  - `readCooldownRemaining(storageKey)` and `saveCooldownUntil(storageKey, seconds)` persisting only a Unix deadline timestamp in `localStorage` (no OTPs or tokens stored).

### Customer App (`frontend/`)
- `frontend/src/components/LoginPopup/LoginPopup.jsx`
  - Added synchronous `useRef` in-flight guards (`otpRequestInFlightRef`, `otpVerifyInFlightRef`).
  - Persisted 60-second cooldown across modal close, remount, and page reload via `CUSTOMER_OTP_COOLDOWN_KEY`.
  - Replaced per-second interval churn with a stable deadline-based countdown.
  - Wired `classifyOtpError()` to display actionable error banners/toasts and enforce server-requested cooldowns without automatic retries.
  - Preserved 8-digit OTP verification and existing Supabase Auth flow.

### Admin App (`admin/`)
- `admin/src/context/AdminAuthContext.jsx`
  - Wired `classifyOtpError()` inside `requestAdminOtp()` and returned `{ success, message, code, kind, retryAfterSeconds }`.
- `admin/src/pages/Login/AdminLogin.jsx`
  - Added synchronous `useRef` in-flight guards (`otpRequestInFlightRef`, `otpVerifyInFlightRef`).
  - Persisted 60-second cooldown across remounts and reloads via `ADMIN_OTP_COOLDOWN_KEY`.
  - Replaced per-second interval churn with a stable deadline-based countdown.
  - Displayed classified inline `role="alert"` error messages and enforced cooldowns without automatic retries.
  - Preserved 8-digit OTP verification and server-side `/api/auth/supabase/admin/verify` authorization.

## 3. Supabase Rate-Limit Configuration Audit (Manual Dashboard Check)

Project-wide limits were **not** automatically modified. Check these settings in **Supabase Dashboard → Authentication → Rate Limits**:

| Setting | Why It Matters | Recommended Prototype / Launch Action |
|---|---|---|
| **Built-in vs. Custom SMTP** | Supabase's built-in emailer has very low hourly limits (historically 2 emails/hour) and is shared across both Customer & Admin apps. | Ensure **Custom SMTP (Resend)** is enabled with a **verified sender domain** in Resend. |
| **Rate limit for sending emails** (`over_email_send_rate_limit`) | Controls max emails/hour project-wide. Once exhausted, both Customer and Admin OTP sends fail with HTTP `429`. | Keep conservative while testing; after Resend domain verification is active, adjust to match expected traffic (e.g., 30–100/hr for staging/low-traffic launch). |
| **OTP / Magic Link resend cooldown** | Per-user minimum interval between OTP requests. | Keep at **60 seconds** (matches frontend countdown). |
| **Rate limit for token verification / requests** (`over_request_rate_limit`) | Protects against brute-force and IP flooding. | Keep default Supabase protections enabled; do not disable. |

> **Important:** If `over_email_send_rate_limit` is currently exhausted on the project, frontend protections alone cannot reset the server counter. Wait for the Supabase hourly window to roll over (or verify Custom SMTP with Resend is active and properly configured) before testing live logins again.

## 4. Test & Build Verification

### Customer App (`frontend/`)
- `npm test`: **3/3 test files, 18/18 tests passed**
  - Includes new tests for rapid double-click prevention, persisted 60s cooldown + countdown across remounts, `over_email_send_rate_limit`, and `over_request_rate_limit` (no auto-retry).
- `npm run lint`: **Passed (0 warnings)**
- `npm run build`: **Succeeded** (`dist/assets/index-CJCmuEAY.js`)

### Admin App (`admin/`)
- `npm test`: **3/3 test files, 15/15 tests passed**
  - Includes new tests for rapid double-click prevention, persisted 60s cooldown + countdown across remounts, `over_email_send_rate_limit`, and `over_request_rate_limit` (no auto-retry).
- `npm run lint`: **Passed (0 warnings)**
- `npm run build`: **Succeeded** (`dist/assets/index-BlPb3Io2.js`)

## 5. Security & Scope Confirmation

- Supabase Auth remains the **only** OTP authentication mechanism (no custom OTP generation).
- Supabase rate limits and email confirmations are **not** bypassed or disabled.
- Admin role verification (`/api/auth/supabase/admin/verify`) is preserved.
- No service-role keys, OTPs, tokens, or `.env` files are exposed or committed.
- `PROTOTYPE_MODE=true` remains enabled.

## 6. Pending Live Verification

This report **does not** claim the live production rate-limit error is resolved until:
1. Both Vercel deployments finish building from the latest `origin/master` commit.
2. The Supabase hourly email window has reset (and Resend Custom SMTP with a verified domain is confirmed active).
3. A single live 8-digit OTP login succeeds end-to-end on both Customer and Admin production URLs.
