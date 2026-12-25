# Production Launch Roadmap — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Current State:** `PROTOTYPE_MODE=true` (Management Demo Ready; Commercial Launch Blocked)

Execute these phases strictly in order. Do not skip management sign-off gates.

## Stage 1 — External Email & Auth Unblocking (Technical Prerequisite)
- **Tasks:**
  1. Verify a custom sender domain in **Resend Dashboard** (SPF/DKIM DNS records).
  2. Configure **Supabase Custom SMTP** using Resend credentials and the verified sender email.
  3. Set `VITE_SUPABASE_URL` to the bare origin (`https://crnlpxdteybsqguhjrxt.supabase.co`) in both Vercel projects.
  4. Update `ADMIN_NOTIFICATION_EMAIL` and `RESEND_FROM_EMAIL` in Render Dashboard.
- **Dependencies:** Domain DNS access.
- **Acceptance Criteria:** One live 8-digit Email OTP login succeeds end-to-end on both Customer and Admin production URLs, and zero `over_email_send_rate_limit` or `PGRST125` errors appear.

## Stage 2 — Management Content, Policy & Pricing Sign-Off
- **Tasks:** Complete every item in [MANAGEMENT_APPROVAL_CHECKLIST.md](./MANAGEMENT_APPROVAL_CHECKLIST.md):
  - Official photography replacing all 25 files in [ASSET_REPLACEMENT_GUIDE.md](./ASSET_REPLACEMENT_GUIDE.md).
  - Approved room descriptions, sizes, occupancy, tariffs, GST (`TAX_RATE_PERCENT`), delivery charge, and inventory counts.
  - Approved restaurant menu, prices, dietary tags, and operating hours.
  - Official address, phone, WhatsApp, email, and social URLs.
  - Booking, cancellation, refund, privacy policy, and terms & conditions pages.
  - Official merchant UPI QR image & payment reconciliation owner.
- **Dependencies:** Written approval from resort management.
- **Acceptance Criteria:** Signed checklist with zero `TBD` items for launch scope.

## Stage 3 — Code & Config Hardening Before Cutover
- **Tasks:**
  1. Update `backend/config/prototypeConfig.js` so `getPrototypeConfig()` reads official contact details from environment/config when `PROTOTYPE_MODE=false` (remove `DEMO_CONTACT` fallback in production).
  2. Retire or cleanly gate legacy Stripe route `/api/order/verify` if online card payments remain out of scope.
  3. Add published policy routes (`/privacy`, `/terms`, `/cancellation-policy`) linked in footer & checkout.
  4. Seed approved menu items, room categories, and real `admin_users` accounts.
- **Dependencies:** Stage 2 sign-off.
- **Acceptance Criteria:** All regression suites (`backend`, `frontend`, `admin`), ESLint, and production builds pass with zero hardcoded demo contact data on live pages.

## Stage 4 — Infrastructure, Monitoring & Recovery Readiness
- **Tasks:**
  1. Upgrade Render backend from `plan: free` to an always-on paid plan (eliminates cold starts & enables Shell).
  2. Configure external uptime monitoring on `/api/health` and `/api/ready`.
  3. Add centralized error tracking (e.g., Sentry) with PII/token scrubbing.
  4. Enable/verify automated Supabase PostgreSQL backups and execute one documented restore test on a staging project.
- **Dependencies:** Budget approval from resort owner.
- **Acceptance Criteria:** Sub-second warm API responses, active uptime alert channel, and verified restore test log.

## Stage 5 — Controlled Production Cutover (`PROTOTYPE_MODE=false`)
- **Tasks:**
  1. Flip `PROTOTYPE_MODE=false` (Render) and `VITE_PROTOTYPE_MODE=false` (both Vercel projects) **only after Stages 1–4 pass**.
  2. Run a full controlled smoke test (OTP login, booking request, food order, UPI verification, transactional email, admin CSV export).
  3. Monitor logs and error rates closely for 72 hours.
- **Rollback Plan:** Set `PROTOTYPE_MODE=true` and `VITE_PROTOTYPE_MODE=true` and redeploy immediately if any payment, email, or auth regression occurs.
