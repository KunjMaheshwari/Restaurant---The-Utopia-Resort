# PRODUCTION DEPLOYMENT GUIDE — THE UTOPIA RESORT

## 1. Deploy Backend API on Render (`render.yaml`)
1. Open Render Dashboard → **New → Blueprint** → select `KunjMaheshwari/Restaurant---The-Utopia-Resort` (`master`).
2. Render reads `render.yaml` (`rootDir: backend`, `buildCommand: npm ci --omit=dev`, `startCommand: npm start`, `healthCheckPath: /api/health`).
3. Supply all `sync: false` environment variables (see `ENVIRONMENT_VARIABLES.md`).
4. Verify deployment health:
   ```bash
   curl -i https://<your-render-api>/api/health
   # Expect HTTP 200 {"success":true,"status":"ok","database":"connected"}
   ```
5. Provision the initial admin user once via Render Shell:
   ```bash
   ADMIN_EMAIL=admin@theutopiaresort.com ADMIN_PASSWORD='<strong-password>' npm run seed:admin
   ```

## 2. Update Existing Customer Frontend on Vercel
1. In Vercel Project Settings for `the-utopia-resort-restaurant`:
   - Root Directory: `frontend`
   - Build Command: `npm run build` | Output Directory: `dist`
   - Environment Variable: `VITE_API_URL=https://<your-render-api>`
2. Push to `master` triggers deployment with `frontend/vercel.json` (fixes direct SPA route reloads like `/stay`, `/dining`, `/contact`, `/myorders`).

## 3. Deploy Admin Console on Separate Vercel Project
1. Create a second Vercel project importing the same GitHub repository.
2. Root Directory: `admin` | Build Command: `npm run build` | Output Directory: `dist`.
3. Environment Variable: `VITE_API_URL=https://<your-render-api>`.
4. `admin/vercel.json` enforces `X-Robots-Tag: noindex, nofollow` and `X-Frame-Options: DENY`.
5. Add the deployed Admin URL to backend `ADMIN_URL` and `ALLOWED_ORIGINS`.
