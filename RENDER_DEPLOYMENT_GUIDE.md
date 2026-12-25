# Render Backend Production Deployment Guide

**Target Service:** `utopia-resort-api` (Node.js + Express + Prisma 6 + Supabase PostgreSQL/Auth/Storage)  
**Blueprint:** [render.yaml](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/render.yaml)  
**Safety Default:** `PROTOTYPE_MODE=true` (no live payments, no live transactional email dispatch)

---

## 1. Critical Audit Fix Applied (`render.yaml`)
- **Fixed `buildCommand`**: Changed from `npm ci --omit=dev && npx prisma generate` to **`npm ci && npx prisma generate`**.
  - *Reason:* `prisma` (`^6.19.3`) lives in `devDependencies`. Using `--omit=dev` removed the pinned Prisma 6 CLI, causing `npx prisma generate` to fetch `prisma@latest` (v8.x) which is incompatible with `@prisma/client@6.19.3`.

## 2. Exact Render Service Configuration
| Setting | Value |
|---|---|
| Service Type | Web Service |
| Name | `utopia-resort-api` |
| Runtime | Node (`NODE_VERSION=20.18.0`) |
| Plan | `free` |
| Root Directory | `backend` |
| Build Command | `npm ci && npx prisma generate` |
| Start Command | `npm start` (`node server.js`, listens on `0.0.0.0:$PORT`) |
| Health Check Path | `/api/health` |
| Auto-Deploy | Enabled on `master` |

> **Important:** `server.js` runs **only** a read-only `SELECT 1` connectivity check on startup — it **never** executes Prisma migrations automatically or destructively.

## 3. Required Render Environment Variables Checklist
Set all `sync: false` secrets directly in **Render Dashboard → Service → Environment** (never commit values to GitHub):

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `NODE_VERSION` | Yes | `20.18.0` |
| `PROTOTYPE_MODE` | Yes | Keep `"true"` until resort management approves go-live |
| `SUPABASE_URL` | Yes | Project URL (`https://<project>.supabase.co`) |
| `SUPABASE_ANON_KEY` | Yes | Public/publishable anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Secret — backend-only** (Storage uploads/deletes; never in Vercel) |
| `SUPABASE_STORAGE_BUCKET` | Yes | `utopia-media` |
| `DATABASE_URL` | Yes | Supabase Session Pooler (port `5432`) or Transaction Pooler (port `6543` + `?pgbouncer=true`) |
| `DIRECT_URL` | Yes | Supabase direct connection string (port `5432`) |
| `FRONTEND_URL` | Yes | `https://the-utopia-resort-restaurant.vercel.app` |
| `ADMIN_URL` | Yes | `https://admin-restaurant-the-utopia-resort.vercel.app` |
| `ALLOWED_ORIGINS` | Yes | Comma-separated list including both Vercel URLs (required for CORS!) |
| `RESEND_API_KEY` | Yes (for email) | **Secret — backend-only** |
| `RESEND_FROM_EMAIL` | Yes (for email) | Verified sender domain in Resend Dashboard |
| `ADMIN_EMAIL` | Recommended | Email allowed in `admin_users` for Supabase Email OTP admin login |
| `ADMIN_NOTIFICATION_EMAIL` | Optional | Recipient for `[Admin Alert]` copies |
| `DELIVERY_CHARGE_INR` | Optional | Default `50` |
| `TAX_RATE_PERCENT` | Optional | Default `0` |

### Retired Variables (Safe to Remove from Render After Redeploy)
`MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_DAYS`, `PASSWORD_RESET_MINUTES`, `OTP_EXPIRY_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_PASSWORD`.

## 4. Manual Deployment Steps in Render
1. Open Render Dashboard → select `utopia-resort-api` (or create via Blueprint pointing to `render.yaml`).
2. Confirm **Root Directory** is `backend`, **Build Command** is `npm ci && npx prisma generate`, **Start Command** is `npm start`, and **Health Check Path** is `/api/health`.
3. Add/verify every environment variable listed above (especially `ALLOWED_ORIGINS`, `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_*`, `RESEND_*`, `ADMIN_EMAIL`, and `PROTOTYPE_MODE=true`).
4. Remove the retired MongoDB/JWT/legacy-OTP variables.
5. Trigger a **Manual Deploy → Deploy latest commit** on `master`.
6. Wait for status **Live** and check the deploy logs for `Supabase PostgreSQL connected via Prisma` and `Server started`.
7. Once live, set `VITE_API_URL` in **both** Vercel projects (`frontend` & `admin`) to your Render service URL and redeploy them.

## 5. Post-Deployment Verification
Replace `<RENDER_URL>` with your actual Render service URL:
```bash
curl -i <RENDER_URL>/api/health
curl -i <RENDER_URL>/api/ready
curl -i <RENDER_URL>/api/auth/supabase/status
curl -i -H "Origin: https://the-utopia-resort-restaurant.vercel.app" <RENDER_URL>/api/config/mode
curl -i -H "Origin: https://evil.example.com" <RENDER_URL>/api/config/mode
```
Expected:
- `/api/health` → `200` (`database: "postgresql_connected"`, `orm: "prisma"`, `auth: "supabase_auth"`, `prototypeMode: true`)
- `/api/ready` → `200` (`ready: true`)
- `/api/auth/supabase/status` → `200` (`configuredProvider: "resend"`, `activeProvider: "prototype-preview"`, `otpProvider: "supabase_auth"`, zero secrets)
- Vercel origin → `200` with `Access-Control-Allow-Origin` header
- Unknown origin → `403` with **no stack trace**

## 6. Local Verification Results (Pre-Deploy)
- `npx prisma validate`: **PASS**
- `npx prisma generate`: **PASS** (`v6.19.3`)
- `backend/` `npm test`: **`4/4` test files passed (`18/18` tests)**
- Production-mode smoke test (`NODE_ENV=production`): `/api/health` **`200`**, `/api/ready` **`200`**, `/api/auth/supabase/status` **`200`**, unauthorized CORS origin **`403`** (`has_stack: false`).
  - *(Note: Local `backend/.env` does not define `ALLOWED_ORIGINS`, so verify `ALLOWED_ORIGINS` is set in Render Dashboard.)*
