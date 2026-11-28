# PROTOTYPE DEPLOYMENT REPORT — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026  
**Repository**: `KunjMaheshwari/Restaurant---The-Utopia-Resort` (branch: `master`)

---

## 1. Current Cloud Provisioning Status (Honest Verification)

| Component | Target Platform | Current Status | Notes |
|---|---|---|---|
| **Customer Website** | Vercel (`frontend/`) | ⚠️ Existing URL live on older build (`https://the-utopia-resort-restaurant.vercel.app/`), **needs Root Directory=`frontend` + redeploy** | Local `VERCEL_TOKEN` / `vercel` CLI not configured. Live probe returned `200` on `/` and `404` on `/stay` until redeployed with `frontend/vercel.json`. |
| **Admin Dashboard** | Separate Vercel Project (`admin/`) | ⏳ **Not yet provisioned** | Ready to deploy (`admin/vercel.json`, `admin/vite.config.js`, zero `localhost:4000` in `dist/`). Requires Vercel dashboard project creation. |
| **Backend API** | Render (`backend/`, `render.yaml`) | ⏳ **Not yet provisioned** | Local `RENDER_API_KEY` / `render` CLI not configured. `render.yaml` configured for **Free Tier** (`plan: free`, `PROTOTYPE_MODE="true"`). |
| **Prototype Database** | MongoDB Atlas (M0 Free Tier) | ⏳ **Not yet provisioned** | Dedicated prototype database required (never connect to production). Idempotent seed script `npm run seed:demo` tested and ready. |

---

## 2. Exact Manual Deployment Steps (Zero-Cost Prototype Stack)

### Step A — MongoDB Atlas (M0 Free Tier — \$0/month)
1. Create a free M0 cluster and a dedicated database named `utopia-resort-prototype`.
2. Create a database user with `readWrite` permission on `utopia-resort-prototype` only.
3. Add network access for Render outbound IPs (or temporary `0.0.0.0/0` strictly for the isolated prototype DB).
4. Copy the connection string into `MONGODB_URI`.

### Step B — Render Backend API (Free Tier — \$0/month)
1. In Render Dashboard → **New → Blueprint**, connect `KunjMaheshwari/Restaurant---The-Utopia-Resort` (`master`).
2. `render.yaml` automatically configures:
   - `rootDir: backend`, `plan: free`, `buildCommand: npm ci --omit=dev`, `startCommand: npm start`, `healthCheckPath: /api/health`, `PROTOTYPE_MODE: "true"`.
3. Set the required secrets in Render Environment Variables:
   - `MONGODB_URI` = *(Atlas prototype URI)*
   - `JWT_SECRET` = *(random 32+ character prototype-only secret)*
   - `FRONTEND_URL` = `https://the-utopia-resort-restaurant.vercel.app`
   - `ADMIN_URL` = `https://<your-vercel-admin-domain>`
   - `ALLOWED_ORIGINS` = `https://the-utopia-resort-restaurant.vercel.app,https://<your-vercel-admin-domain>`
   - Leave `STRIPE_*` and `SMTP_*` **unset** (and `PROTOTYPE_MODE=true` guarantees they remain disabled).
4. After deploy succeeds, seed the demo dataset & demo admin once via Render Shell or local shell with prototype `MONGODB_URI`:
   ```bash
   cd backend
   DEMO_ADMIN_EMAIL=admin@theutopiaresort.example.com DEMO_ADMIN_PASSWORD='<strong-demo-password>' npm run seed:demo
   ```

### Step C — Vercel Customer Website (Hobby Free Tier — \$0/month)
1. Open the existing Vercel project for `the-utopia-resort-restaurant.vercel.app`.
2. Set **Root Directory**: `frontend`, **Framework**: `Vite`, **Build Command**: `npm run build`, **Output Directory**: `dist`.
3. Set Environment Variables (Production & Preview):
   - `VITE_PROTOTYPE_MODE` = `true`
   - `VITE_API_URL` = `https://<your-render-backend-domain>`
4. Trigger **Redeploy** of `master`.

### Step D — Vercel Admin Dashboard (Separate Hobby Project — \$0/month)
1. Create a **new** Vercel project pointing to `KunjMaheshwari/Restaurant---The-Utopia-Resort` (`master`).
2. Set **Root Directory**: `admin`, **Framework**: `Vite`, **Build Command**: `npm run build`, **Output Directory**: `dist`.
3. Set Environment Variables:
   - `VITE_PROTOTYPE_MODE` = `true`
   - `VITE_API_URL` = `https://<your-render-backend-domain>`
4. Deploy and add the resulting Admin URL to `ADMIN_URL` & `ALLOWED_ORIGINS` on Render.

---

## 3. Persistent Image Storage & Cost Analysis

| Service | Prototype Plan | Monthly Cost | Trade-offs & Free Alternatives |
|---|---|---|---|
| **Vercel (Customer + Admin)** | Hobby | **\$0 / mo** | Full HTTPS, CDN, SPA rewrites. |
| **Render (Backend API)** | Free Web Service | **\$0 / mo** | Spins down after 15 min idle (~30s cold wake); ephemeral local disk. Upgrade to Starter (\$7/mo) only after management approval. |
| **MongoDB Atlas** | M0 Shared | **\$0 / mo** | 512MB storage — ample for synthetic prototype dataset. |
| **Image Uploads (`backend/uploads/`)** | Static `/assets/food/*` in seed | **\$0 / mo** | All 10 seeded demo dishes use static `/assets/food/...` images that survive Render restarts. Admin local file uploads on Render Free Tier reset on container restart. Free alternative if persistent demo uploads are needed: Cloudinary Free Tier (25 credits/mo, \$0) instead of Render Persistent Disk (paid). |
| **Total Prototype Monthly Cost** | **Free Tier Stack** | **\$0 / mo** | Zero paid services activated without explicit authorization. |
