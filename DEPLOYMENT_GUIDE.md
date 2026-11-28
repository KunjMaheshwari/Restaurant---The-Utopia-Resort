# DEPLOYMENT GUIDE — THE UTOPIA RESORT & RESTAURANT

## Architecture
- **Backend API (`backend/`)**: Deploy to Render, Railway, or Fly.io (Node.js 20+).
- **Customer Web App (`frontend/`)**: Deploy to Vercel or Netlify (Vite static build).
- **Admin Console (`admin/`)**: Deploy as a separate Vercel/Netlify project (Vite static build).

---

## 1. Backend Deployment
1. Set root directory to `backend`.
2. Build command: `npm ci`
3. Start command: `npm start`
4. Configure all environment variables from `backend/.env.example` (never use dev secrets).
5. Verify health check: `GET https://<api-domain>/api/health` returns `200 OK` with `database: "connected"`.
6. Provision the first admin account once via shell/CLI:
   ```bash
   ADMIN_EMAIL=admin@theutopiaresort.com ADMIN_PASSWORD='<strong-password>' npm run seed:admin
   ```
7. In Stripe Dashboard → Webhooks, register `https://<api-domain>/api/order/webhook` for `checkout.session.completed` and `checkout.session.expired` and set `STRIPE_WEBHOOK_SECRET`.

---

## 2. Customer Frontend Deployment
1. Set root directory to `frontend`.
2. Build command: `npm run build` | Output directory: `dist`.
3. Set `VITE_API_URL=https://<api-domain>`.
4. Add SPA rewrite (`/* -> /index.html`).

---

## 3. Admin Console Deployment
1. Set root directory to `admin`.
2. Build command: `npm run build` | Output directory: `dist`.
3. Set `VITE_API_URL=https://<api-domain>`.
4. Add SPA rewrite (`/* -> /index.html`).
5. Ensure both deployed frontend and admin origins are included in backend `ALLOWED_ORIGINS`.
