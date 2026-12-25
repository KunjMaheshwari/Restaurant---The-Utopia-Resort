# Phase 12 — Authentication & OTP Production Readiness Report

**Date:** 2026-12-25  
**Base Commit:** `ea2d2d0da1847716fddb9788a30904568693d549`  
**Mode:** `PROTOTYPE_MODE=true` (zero live OTPs sent, zero production accounts modified)

## 1. Authentication Architecture Audit Findings

- **Single Identity Provider:** Supabase Auth handles both Customer and Admin passwordless **8-digit Email OTP** authentication. No custom OTP generation or password storage exists in PostgreSQL.
- **Customer vs. Admin Registration Isolation:**
  - Customer (`LoginPopup.jsx`): `shouldCreateUser: true` (allows new guests to self-register).
  - Admin (`AdminAuthContext.jsx`): `shouldCreateUser: false` (prevents arbitrary email sign-ups from creating accounts via the admin portal).
- **Server-Side Authorization (`backend/middleware/supabaseAuth.js`):**
  - Exclusively reads `Authorization: Bearer <token>`, verifies token via Supabase Auth (`client.auth.getUser(token)`), resolves role strictly from `admin_users` (never client body/headers/`user_metadata`), and strips spoofed `req.body.role` / overwrites `req.body.userId`.
- **Rate Limiting & Error Classification:** Synchronous `useRef` double-click guards, `localStorage`-persisted 60-second cooldowns, and structured classification (`over_email_send_rate_limit`, `over_request_rate_limit`, per-user cooldown, `smtp_error`) are active in both apps.
- **No Sensitive Logging:** Confirmed zero `console.log`/`warn`/`error` statements print OTPs, access tokens, or refresh tokens in `frontend/src`, `admin/src`, or `backend/`.
- **Session Refresh Sync Gap Found & Fixed:** Both `supabaseClient.js` modules enabled `autoRefreshToken: true`, but neither `StoreContext.jsx` nor `AdminAuthContext.jsx` subscribed to `supabase.auth.onAuthStateChange()`. Added safe listeners for `TOKEN_REFRESHED` and `SIGNED_OUT` so rotated JWTs stay synchronized in state and `localStorage` without mid-session `401` errors (and in Admin, token updates always re-verify role server-side via `/api/user/me`).

## 2. Resend & SMTP Verification Status (Read-Only API Check)

- **Resend API check (2026-12-25, zero emails sent, zero keys printed):**
  - `RESEND_DOMAINS_COUNT=1`
  - `VERIFIED_COUNT=0`
- **Interpretation:** A custom domain has been added in Resend Dashboard, **but its DNS verification is NOT yet complete**. Live email delivery cannot be claimed as ready until `VERIFIED_COUNT >= 1` and Supabase Custom SMTP is confirmed to use that verified sender domain.

## 3. Customer & Admin Authentication Status

| Area | Status | Notes |
|---|---|---|
| **Customer 8-digit OTP UI & validation** | Verified (Automated) | Tests cover 8 digits, non-numeric stripping, paste with dashes, cooldown, double-click guard, rate-limit errors. |
| **Customer Token Refresh Sync** | Fixed & Tested | `onAuthStateChange` added to `StoreContext.jsx`. |
| **Admin `shouldCreateUser: false` & RBAC** | Verified (Automated) | `AdminAuthContext.jsx` + `supabaseAuth.js` enforce server-side `admin_users` allowlist. |
| **Admin Token Refresh Sync** | Fixed & Tested | `onAuthStateChange` added to `AdminAuthContext.jsx` (re-verifies `/api/user/me` on refresh). |
| **Live 8-Digit OTP Email Delivery** | **Blocked (External)** | Pending Resend domain DNS verification (`VERIFIED_COUNT=0`) and explicit approval for a single live test OTP. |

## 4. Remaining Blockers

1. Complete DNS verification for the added domain in **Resend Dashboard** (`VERIFIED_COUNT` must reach `1`).
2. Confirm **Supabase Dashboard → Authentication → SMTP Settings** uses Resend SMTP with an email on that verified domain.
3. Clean `VITE_SUPABASE_URL` on Customer Vercel project to bare origin (`https://crnlpxdteybsqguhjrxt.supabase.co`).
4. Run one explicitly approved live 8-digit OTP login on Customer and Admin production URLs.
