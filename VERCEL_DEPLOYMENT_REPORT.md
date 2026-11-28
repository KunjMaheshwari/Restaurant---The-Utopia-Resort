# Vercel Deployment Validation Report

**Date**: 2026-11-29  
**Repository**: `KunjMaheshwari/Restaurant---The-Utopia-Resort` (branch `master`, commit `91996ed`)  
**Production Customer Domain**: https://the-utopia-resort-restaurant.vercel.app/  
**Production Admin Console Domains**:
- https://admin-restaurant-the-utopia-resort.vercel.app/
- https://restaurant-the-utopia-resort-admin.vercel.app/

---

## 1. Root-Cause Diagnosis & Resolution of Previous Vercel Cloud Failures

During initial inspection of GitHub Deployment statuses, every commit since `84c6452` had failed on Vercel (`Deployment has failed`) while passing on GitHub Actions (`Node 20`), leaving `the-utopia-resort-restaurant.vercel.app` stuck on a stale September 2024 / May 2026 build where `/stay` returned `404 NOT_FOUND`.

- **Root Cause**: The Vercel projects were originally created in September 2024 when Vercel defaulted to **Node.js `18.x`** (now retired on Vercel and incompatible with `>=20` packages in `package-lock.json`), and `package.json` had no `"engines"` field to instruct Vercel to select Node 20+.
- **Fix Applied (Commit `91996ed`)**: Added `"engines": { "node": ">=20.0.0" }` to `frontend/package.json`, `admin/package.json`, and `backend/package.json`.
- **Live Cloud Result on Push of `91996ed`**:
  - `Vercel – restaurant_the_utopia_resort`: **`success` (`Deployment has completed`)**
  - `Vercel – admin-restaurant-the-utopia-resort`: **`success` (`Deployment has completed`)**
  - `Vercel – restaurant-the-utopia-resort-admin`: **`success` (`Deployment has completed`)**

---

## 2. Live Production Verification on `https://the-utopia-resort-restaurant.vercel.app/`

| Check | Result | Status |
| --- | --- | --- |
| Existing Production Domain Preserved | `https://the-utopia-resort-restaurant.vercel.app/` (no duplicate customer project created) | **PASSED** |
| Latest Build Active | `<title>THE UTOPIA RESORT \| Prototype Demo — Heritage Resort & Pure Vegetarian Restaurant</title>` | **PASSED** |
| Zero `localhost` / Secrets in Bundle | Verified locally (`grep` across `dist/` = 0 matches) and on live `/assets/index-6zPn8TkD.js` | **PASSED** |
| Direct URL Navigation & Hard Refresh (`HTTP 200`) | `/` (`200`), `/stay` (`200`), `/dining` (`200`), `/experiences` (`200`), `/weddings` (`200`), `/gallery` (`200`), `/contact` (`200`), `/profile` (`200`), `/cart` (`200`), `/order` (`200`), `/myorders` (`200`), `/verify` (`200`) | **PASSED** |
| Live Admin Console Deployment | `https://admin-restaurant-the-utopia-resort.vercel.app/` returns `HTTP 200` (`Admin Console \| The Utopia Resort & Restaurant`) | **PASSED** |
| Live Frontend-to-Backend API Connectivity | `VITE_API_URL` is currently unset in Vercel Environment Variables because the Render backend + MongoDB Atlas prototype DB are not yet provisioned | **BLOCKED (Awaiting Render Backend URL)** |

---

## 3. Remaining Vercel Environment Variable Configuration (Once Render Backend Is Live)

1. In Vercel Dashboard → Project `restaurant_the_utopia_resort` → **Settings → Environment Variables**, set:
   - `VITE_PROTOTYPE_MODE` = `true`
   - `VITE_API_URL` = `https://<your-render-backend-service>.onrender.com`
2. Repeat the same two variables on the Admin Vercel project (`admin-restaurant-the-utopia-resort`) and click **Redeploy** so Vite embeds `VITE_API_URL` at build time.
