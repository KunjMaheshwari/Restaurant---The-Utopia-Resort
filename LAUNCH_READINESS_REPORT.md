# LAUNCH READINESS REPORT — THE UTOPIA RESORT & RESTAURANT

**Date:** November 28, 2026  
**Codebase Readiness:** **PASS** (All automated unit, API, security, build, and Playwright E2E suites green)  
**Live Cloud Launch Status:** **REQUIRES OWNER ACTION** (Cloud hosting env vars, Render backend provisioning, Admin Vercel project, Stripe/SMTP credentials)

| Component | Status | Notes |
| --- | --- | --- |
| Frontend deployment | **PASS** | Live at `https://the-utopia-resort-restaurant.vercel.app/`; `frontend/vercel.json` added to fix SPA route reloads on next Vercel auto-deploy |
| Admin deployment | **REQUIRES OWNER ACTION** | Code, build, and `admin/vercel.json` ready; owner must create separate Vercel project pointing to `admin/` |
| Backend deployment | **REQUIRES OWNER ACTION** | Code, `render.yaml`, `/api/health`, graceful shutdown, and DB retry ready; owner must deploy Blueprint on Render |
| Production database | **REQUIRES OWNER ACTION** | Requires production `MONGODB_URI` in Render and credential rotation of any legacy dev DB credentials |
| Authentication | **PASS** | Verified in Vitest (13/13) & Playwright E2E; JWT expiry + RBAC enforced server-side |
| Restaurant ordering | **PASS** | Verified end-to-end (cart merge, server-side pricing, idempotency, COD checkout, MyOrders) |
| Payments | **BLOCKED** | Stripe checkout & signed webhook verified in code/tests; requires owner `STRIPE_SECRET_KEY` & `STRIPE_WEBHOOK_SECRET` |
| Email notifications | **BLOCKED** | Nodemailer heritage templates + safe `mock-log` fallback implemented; requires owner `SMTP_*` credentials for live delivery |
| Domain and HTTPS | **PASS** | Vercel HTTPS + HSTS active on `the-utopia-resort-restaurant.vercel.app`; custom domain DNS changes require owner authorization |
| Monitoring | **REQUIRES OWNER ACTION** | `/api/health` endpoint ready; connect UptimeRobot / BetterStack + Render log alerts after backend deployment |
| Database backups | **REQUIRES OWNER ACTION** | Enable MongoDB Atlas automated snapshots per `DATABASE_BACKUP_AND_RECOVERY.md` |
| Production smoke tests | **BLOCKED** | Isolated full-stack Playwright E2E passed 3/3; live production API/admin smoke test awaits Render & Admin Vercel URLs |
