# Production Risk Register — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Base Commit:** `2ce5b7a6cb6abc3cdd1570a879482057b54c6c7f`

| ID | Risk | Severity | Category | Current Mitigation | Required Action |
|---|---|---|---|---|---|
| **R-01** | **OTP / Auth emails fail or hit rate limits** due to unverified Resend domain & Supabase hourly cap | **Critical** | Auth / Email | Frontend double-click `useRef` guard, persisted 60s cooldown, structured error classification (`072fdfc`) | Verify sender domain in Resend Dashboard, confirm Supabase Custom SMTP, and run live 8-digit OTP QA on both apps |
| **R-02** | **Demo contact details leak into live mode** (`getPrototypeConfig()` returns `DEMO_CONTACT` even when `PROTOTYPE_MODE=false`) | **Critical** | Brand / Operations | `PROTOTYPE_MODE=true` currently prevents live cutover | Refactor `backend/config/prototypeConfig.js` to load official env/DB contact details when `PROTOTYPE_MODE=false` |
| **R-03** | **Unapproved pricing / `TAX_RATE_PERCENT: 0`** causes incorrect billing if switched live | **Critical** | Financial / Legal | Prototype notices & `PROTOTYPE_MODE=true`; payments are demo-only | Obtain accountant/management sign-off on tariffs, menu prices, GST, and delivery charge before launch |
| **R-04** | **Missing published legal/refund/cancellation policies** | **High** | Compliance | No live payments collected yet | Publish approved Privacy, Terms, Booking, Cancellation & Refund policies before enabling real payments |
| **R-05** | **Placeholder / stock photography presented as final property** | **High** | Brand / Trust | Honest *"curated preview imagery"* copy added across Home & Gallery | Replace all 25 assets per `docs/ASSET_REPLACEMENT_GUIDE.md` with approved resort photography |
| **R-06** | **Render Free Tier cold starts (~50s sleep)** degrade booking/order UX for real guests | **High** | Reliability / UX | `/api/health` endpoint ready | Upgrade Render `utopia-resort-api` from `plan: free` to an always-on tier prior to launch |
| **R-07** | **No automated backup restore drill or error tracking** | **High** | Operations | Supabase manages DB; structured logs + graceful shutdown implemented | Configure uptime alerts, error tracking (scrubbing PII/tokens), and perform a staging restore drill |
| **R-08** | **Vercel Customer `VITE_SUPABASE_URL` had `/rest/v1/` suffix** in earlier live bundle | **Medium** | Configuration | `normalizeSupabaseUrl()` strips path suffixes safely (`7b36465`) | Clean the Vercel env variable directly to bare origin `https://crnlpxdteybsqguhjrxt.supabase.co` |
| **R-09** | **Manual UPI UTR verification workload & reconciliation delay** | **Medium** | Operations | Strict `Verified`-only revenue accounting, duplicate UTR `409` guard, dedicated `/payments` queue | Assign daily finance owner SOP or evaluate an approved payment gateway post-launch |
| **R-10** | **Legacy Stripe `/api/order/verify` route still mounted** | **Low** | Code Hygiene | `allowLiveStripe: false` blocks live Stripe charges | Retire or explicitly gate legacy Stripe route in Stage 3 |
| **R-11** | **Admin main bundle slightly over 500 kB** (`503.55 kB` gzip `152.29 kB`) | **Low** | Performance | All 11 admin routes are already lazy-loaded (`b8a09fc`) | Optional Rollup `manualChunks` split for `@supabase/supabase-js` and React vendor |
