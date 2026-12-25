# Phase 10 — Production Gap Analysis

**Date:** 2026-12-25  
**Base Commit:** `2ce5b7a6cb6abc3cdd1570a879482057b54c6c7f`  
**Mode:** `PROTOTYPE_MODE=true` (zero feature changes, zero live OTPs, zero production mutations)

## 1. Status Classification Key

- **Implemented & Verified** — Built and proven by automated tests, static analysis, or live read-only checks.
- **Implemented, Not Live-Verified** — Built and passing mocked/unit tests, but not yet verified against real external services/users.
- **Partially Implemented** — Core plumbing exists, but production configuration, content, or edge-case hardening remains incomplete.
- **Not Implemented** — Absent from the current system and required only if requested by management.
- **Awaiting Management Approval** — Blocked on official business content, pricing, policies, or assets.

## 2. Domain-by-Domain Gap Matrix

| Domain | Capability | Status | Exact Evidence / Gap |
|---|---|---|---|
| **Authentication** | Supabase Auth 8-digit Email OTP UI & rate-limit guards | Implemented, Not Live-Verified | Tested via Vitest (`otpAuth.test.jsx`); live email OTP delivery paused due to Supabase hourly email rate limit & pending Resend sender domain verification. |
| **Authentication** | `VITE_SUPABASE_URL` origin normalization | Implemented & Verified | Fixed in `7b36465`; Customer Vercel env var should still be cleaned from `/rest/v1/` to bare origin in Vercel Dashboard. |
| **Authorization** | Server-side JWT verification & `admin_users` allowlist | Implemented & Verified | `supabaseAuth.js` strips spoofed `userId`/`role`; `adminAuth.js` enforces role; 17/17 unauth/bad-JWT rejections verified live in earlier QA. |
| **Database & RLS** | Supabase PostgreSQL + Prisma (18 tables, 33 RLS policies) | Implemented & Verified | `npx prisma validate` valid; live `/api/health` and `/api/ready` report `postgresql_connected` / `ok`. |
| **Booking Workflows** | Room booking request (`Pending Confirmation`) | Implemented & Verified (Tests) / Awaiting Approval (Live Data) | Date/guest validation, double-submit guard, and admin desk tested. Real room inventory counts, approved tariffs, and confirmation SLAs **await management approval**. |
| **Food Ordering** | Pure veg menu, cart, server-authoritative pricing, status flow | Implemented & Verified (Tests) / Awaiting Approval (Live Menu) | `buildAuthoritativeOrderItems()` fetches DB prices; `Authorization: Bearer` fixed (`d041e3f`). Final approved menu, prices, and operating hours **await management approval**. |
| **Payments** | COD + Manual UPI QR verification & duplicate UTR check | Partially Implemented / Awaiting Approval | Revenue accounting strictly counts only `Verified` payments. Demo QR placeholder (`/assets/upi/utopia-upi-qr.png`) must be replaced with official merchant QR; `allowLiveStripe` is hardcoded `false`. |
| **Tax & Delivery Config** | `TAX_RATE_PERCENT` & `DELIVERY_CHARGE_INR` | Partially Implemented / Awaiting Approval | `render.yaml` sets `TAX_RATE_PERCENT: 0` and `DELIVERY_CHARGE_INR: 50`. Must be confirmed by resort accounting before commercial launch. |
| **Email & Notifications** | Resend transactional emails | Implemented, Not Live-Verified | `activeProvider` is `"prototype-preview"` because `PROTOTYPE_MODE=true`; `ADMIN_NOTIFICATION_EMAIL` in `render.yaml` is still `concierge-demo@theutopiaresort.example.com`; Resend sender domain verification is pending. |
| **Contact & Legal** | Contact info, social links, booking/cancellation/refund/privacy/terms | Awaiting Management Approval | `backend/config/prototypeConfig.js` still returns `DEMO_CONTACT` in `getPrototypeConfig()` even when `PROTOTYPE_MODE=false`. Policy pages are not yet published. |
| **Media & Assets** | Supabase Storage (`utopia-media`, JPEG/PNG/WebP, 5 MB) | Implemented & Verified / Awaiting Approval (Photos) | `storage-and-upload.test.js` passes; 25 local preview assets in `frontend/public/assets/` await replacement with approved photography (`docs/ASSET_REPLACEMENT_GUIDE.md`). |
| **Hosting & Performance** | Render backend plan & cold starts | Partially Implemented | `render.yaml` uses `plan: free` (sleeps when idle, causing ~50s cold starts and lacking Shell access). Recommended upgrade to paid always-on plan before commercial launch. |
| **Monitoring & Backups** | Error tracking, uptime alerts, restore drills | Not Implemented | Structured logging, `/api/health`, `/api/ready`, and graceful shutdown exist (`server.js`), but no external uptime monitor, error tracker (e.g., Sentry), or verified DB backup restore drill is configured. |
| **API Hygiene** | Legacy Stripe `/api/order/verify` route | Partially Implemented | Still mounted in `orderRoute.js` despite `allowLiveStripe: false`. Should be formally disabled/retired or explicitly gated. |

## 3. Automated Test vs. Live Verification Summary

- **Automated tests (verified at `2967abd`):** Backend `18/18`, Frontend `29/29`, Admin `15/15` (`62/62` total), ESLint `0` warnings, both Vite builds green.
- **Playwright Visual QA (verified at `b94424d`):** 14 screenshots captured & inspected across 7 viewports (`375px`–`1920px`); `0` overflows, `0` broken images, `0` unlabeled controls.
- **Live Read-Only Checks (2026-12-25):** Render `/api/health` (`200 OK`), `/api/ready` (`200 OK`), `/api/auth/supabase/status` (`200 OK`), Vercel Customer & Admin (`HTTP/2 200`).
- **NOT Live-Verified:** End-to-end live 8-digit Email OTP login, live Resend transactional email delivery, live merchant UPI payment verification, and production DB backup restoration.
