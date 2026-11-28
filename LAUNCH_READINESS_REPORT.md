# LAUNCH READINESS REPORT — THE UTOPIA RESORT & RESTAURANT

**Last Verified:** November 28, 2026  
**Latest Verified Codebase Commit:** `302ad56` (+ smoke test script)  
**Overall Cloud Launch Status:** **REQUIRES OWNER ACTION** (Cloud platform logins/tokens for Render, Vercel, MongoDB Atlas, Stripe, and SMTP are not present in this local environment; stopped cleanly at cloud provisioning without fabricating any deployment).

---

## Component Status Matrix

| Component | Deployment URL | Status | Verification Evidence & Remaining Blocker |
| --- | --- | --- | --- |
| **Customer Frontend (Vercel)** | `https://the-utopia-resort-restaurant.vercel.app/` | **REQUIRES OWNER ACTION** | `/` returns `HTTP/2 200` (HTTPS + HSTS), but `/stay`, `/dining`, `/contact`, etc. currently return `HTTP/2 404` because Vercel has not yet redeployed commit `302ad56` (`frontend/vercel.json`) and `VITE_API_URL` must point to the Render backend URL. |
| **Admin Console (Vercel)** | *Not provisioned yet* | **REQUIRES OWNER ACTION** | `admin/` builds cleanly (`admin/vercel.json` adds SPA rewrites + `noindex`), but no `VERCEL_TOKEN` / `~/.vercel` auth exists locally to create the separate Vercel project. |
| **Backend API (Render)** | *Not provisioned yet* | **REQUIRES OWNER ACTION** | `render.yaml`, `/api/health`, graceful shutdown, DB retry, and 13/13 Vitest tests pass, but no `RENDER_API_KEY` / `~/.render` auth exists locally to deploy on Render. |
| **MongoDB Atlas (Production)** | *Not provisioned yet* | **REQUIRES OWNER ACTION** | Requires owner's production Atlas cluster, dedicated DB user, network access allowlist, automated snapshots, and `MONGODB_URI` configured in Render. |
| **Stripe Payments (Test → Live)** | *Not configured yet* | **BLOCKED** | Webhook signature validation and server-side pricing verified in code/tests; requires owner's `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in Render. |
| **SMTP Email Notifications** | *Not configured yet* | **BLOCKED** | Branded Nodemailer templates + safe `mock-log` fallback ready; requires owner's `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`. |
| **Uptime & Error Monitoring** | *Not configured yet* | **REQUIRES OWNER ACTION** | Attach UptimeRobot / BetterStack to `https://<render-api>/api/health` once backend is deployed. |
| **Production E2E / Smoke Tests** | `scripts/smokeTestProduction.mjs` | **BLOCKED** | Isolated full-stack Playwright E2E passed `3/3`; live production smoke test awaits Render & Admin Vercel URLs. |

---

## Exact Owner Actions Required to Go Live

1. **MongoDB Atlas**: Create/select production database user → copy SRV `MONGODB_URI` → enable automated daily backups.
2. **Render (`render.yaml`)**: Go to Render Dashboard → **New → Blueprint** → connect `KunjMaheshwari/Restaurant---The-Utopia-Resort` (`master`) → paste `MONGODB_URI`, strong `JWT_SECRET` (32+ chars), `FRONTEND_URL=https://the-utopia-resort-restaurant.vercel.app`, `ADMIN_URL`, `ALLOWED_ORIGINS`, plus optional Stripe Test & SMTP vars → Deploy → verify `GET https://<render-url>/api/health` returns `200 OK` → run `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin` once in Render Shell.
3. **Vercel (Customer Frontend)**: Open existing `the-utopia-resort-restaurant` project → ensure Root Directory is `frontend` → set `VITE_API_URL=https://<render-url>` → trigger Redeploy of `master` so `frontend/vercel.json` takes effect.
4. **Vercel (Admin Console)**: Create a new Vercel project for the same repo → set Root Directory to `admin` → set `VITE_API_URL=https://<render-url>` → Deploy → add the resulting Admin URL to Render's `ADMIN_URL` and `ALLOWED_ORIGINS`.
5. **Run Live Smoke Test**:
   ```bash
   PROD_FRONTEND_URL=https://the-utopia-resort-restaurant.vercel.app \
   PROD_BACKEND_URL=https://<your-render-url> \
   PROD_ADMIN_URL=https://<your-admin-url> \
   node scripts/smokeTestProduction.mjs
   ```
