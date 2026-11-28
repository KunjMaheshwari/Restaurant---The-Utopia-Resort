# LIVE SMOKE TEST REPORT — THE UTOPIA RESORT PROTOTYPE

**Date**: November 2026

---

## 1. Live URL Probe Results (Observed)

| Target | Observed Result | Status |
|---|---|---|
| `GET https://the-utopia-resort-restaurant.vercel.app/` | `HTTP/2 200` (cached older build, `age: 12319s`) | ⚠️ Needs Vercel redeploy of latest `master` |
| `GET https://the-utopia-resort-restaurant.vercel.app/stay` | `HTTP/2 404` | ❌ Pending Vercel Root Directory=`frontend` + redeploy |
| Admin Dashboard URL | *Not yet provisioned* | ⏳ Pending Vercel Admin project creation |
| Backend Render API URL | *Not yet provisioned* | ⏳ Pending Render Blueprint deployment |

---

## 2. Verified Isolated Local Prototype E2E Results (Pre-Deploy Gate)
All automated tests ran against isolated preview builds (`frontend/dist`, `admin/dist`) and an in-memory MongoDB backend (`PROTOTYPE_MODE=true`):

| Verification Check | Result |
|---|---|
| Backend Unit, Security, Concurrency & Idempotent Seed Suite (`cd backend && npm test`) | ✅ **46 / 46 passed** |
| Customer Frontend Unit Suite (`cd frontend && npm test`) + Production Build | ✅ **5 / 5 passed** + Build passed (`1.08s`, `0` `localhost:4000`) |
| Admin Console Unit Suite (`cd admin && npm test`) + Production Build | ✅ **2 / 2 passed** + Build passed (`649ms`, `0` `localhost:4000`) |
| Headed Playwright E2E (`npx playwright test --headed`) | ✅ **3 / 3 passed (1.0m)** |
| 5-Viewport Responsive QA (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800` × 10 routes) | ✅ **50 / 50 checks passed** (`0` overflow, `0` broken images, `0` console page errors) |
| External Redirect Audit (`theutopiaresort.com`, `resavenue.com`, `wa.me`, real `tel:`) | ✅ **0 external redirects** |

---

## 3. Post-Deploy Live Smoke Test Procedure (Run Immediately After Provisioning)
Once Render, MongoDB Atlas, and both Vercel projects are live, execute:

```bash
# 1. Verify Backend Health & Prototype Mode
curl -s https://<render-backend-domain>/api/health
curl -s https://<render-backend-domain>/api/config/mode

# 2. Run Automated Production/Prototype Smoke Test
BACKEND_URL=https://<render-backend-domain> node scripts/smokeTestProduction.mjs

# 3. Verify Direct SPA Navigation & Refresh on Customer & Admin URLs
curl -sI https://the-utopia-resort-restaurant.vercel.app/stay
curl -sI https://the-utopia-resort-restaurant.vercel.app/dining
curl -sI https://<vercel-admin-domain>/orders
```
