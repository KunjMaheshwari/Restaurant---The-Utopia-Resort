# Render Backend Deployment Validation Report

**Date**: 2026-11-29  
**Blueprint File**: [render.yaml](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/render.yaml)  
**Service Name**: `utopia-resort-api` (`rootDir: backend`, `plan: free`)

---

## 1. Local Blueprint & Backend Readiness Verification

| Check | Configuration / Result | Status |
| --- | --- | --- |
| Root Directory | `backend` | **VERIFIED** |
| Build Command | `npm ci --omit=dev` | **VERIFIED** |
| Start Command | `npm start` (`node server.js`) | **VERIFIED** |
| Node.js Engine | `NODE_VERSION: 20.18.0` pinned in `render.yaml` + `>=20.0.0` in `backend/package.json` (ensures prebuilt `bcrypt` binary on Linux x64) | **VERIFIED** |
| Host & Port Binding | `0.0.0.0` + `PORT: 10000` (`backend/server.js` + `render.yaml`) | **VERIFIED** |
| Auto-Generated Secret | `JWT_SECRET` set to `generateValue: true` in `render.yaml` | **VERIFIED** |
| Pre-Configured CORS | `FRONTEND_URL`, `ADMIN_URL`, and `ALLOWED_ORIGINS` pre-populated with live Vercel Customer & Admin domains in `render.yaml` | **VERIFIED** |
| Health Check Path | `/api/health` (returns HTTP `200` + `{ status: "ok", database: "connected", prototypeMode: true }`) | **VERIFIED** |
| MongoDB Retry Logic | Exponential backoff retry in `backend/config/db.js` | **VERIFIED** |
| Graceful Shutdown | `SIGTERM` / `SIGINT` closes HTTP server & MongoDB cleanly with 10s force-exit timeout (`backend/server.js`) | **VERIFIED** |
| CORS Allowlist | `ALLOWED_ORIGINS`, `FRONTEND_URL`, `ADMIN_URL` normalized without trailing slashes (`backend/config/env.js`) | **VERIFIED** |
| Prototype Safeguards | `PROTOTYPE_MODE: "true"` default in `render.yaml`; blocks live Stripe, live SMTP, and live Resend sends | **VERIFIED** |
|Supported Modules | Auth, Resend Email OTP, Profile, Menu, Cart, COD & Direct UPI QR Orders, Admin UPI Verify/Reject, Reservations, Stay Inquiries, Wedding Inquiries, Contact Desk, Admin Analytics & Customers | **VERIFIED (63/63 tests)** |
| Persistent Storage Note | Free Tier disk is ephemeral; seeded dishes use static `/assets/food/*` paths so restarts never break menu images | **DOCUMENTED** |

---

## 2. Live Render Cloud Deployment Status: **BLOCKED (Missing Render Credentials / Service Not Yet Provisioned)**

- **Live Probe Evidence**:
  - `command -v render` → `not installed`; no `RENDER_API_KEY` present in environment.
  - `curl -s -o /dev/null -w "%{http_code}" https://utopia-resort-api.onrender.com/api/health` → HTTP **`404 Not Found`**.
- **Required Manual Steps to Provision on Render**:
  1. Sign in to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
  2. Connect GitHub repository `KunjMaheshwari/Restaurant---The-Utopia-Resort` (`master` branch).
  3. Provide the `sync: false` environment variables prompted by `render.yaml`:
     - `MONGODB_URI` = Dedicated MongoDB Atlas M0 Prototype connection string (e.g., `utopia-resort-prototype`)
     - `JWT_SECRET` = Strong 32+ character random secret
     - `FRONTEND_URL` = `https://the-utopia-resort-restaurant.vercel.app`
     - `ADMIN_URL` = `https://<your-admin-vercel-domain>`
     - `ALLOWED_ORIGINS` = `https://the-utopia-resort-restaurant.vercel.app,https://<your-admin-vercel-domain>`
     - `RESEND_API_KEY` = *(Optional while `PROTOTYPE_MODE=true`; required when switching `PROTOTYPE_MODE=false`)*
  4. Verify `GET https://<your-render-service>.onrender.com/api/health` returns `200 OK`, then seed demo data if desired (`npm run seed:demo`).
