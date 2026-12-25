# Deployment Guide — The Utopia Resort & Restaurant

## Hosting Topology
- **Customer Frontend**: Vercel (`frontend/`), `https://the-utopia-resort-restaurant.vercel.app/`
- **Admin Dashboard**: Vercel (`admin/`), `https://admin-restaurant-the-utopia-resort.vercel.app/`
- **Backend API**: Render (`render.yaml`, `rootDir: backend`, free tier), health check `/api/health`
- **Database**: MongoDB Atlas (`utopia-resort-prototype`)

## Required Cloud Environment Variables
### Render (`utopia-resort-api`)
- `MONGODB_URI` (secret, MongoDB Atlas URI)
- `MONGODB_DB_NAME=utopia-resort-prototype`
- `JWT_SECRET` (auto-generated or 32+ chars)
- `PROTOTYPE_MODE=true` (keep `true` until resort management approves go-live)
- `ADMIN_USERNAME=namami`
- `ADMIN_PASSWORD_HASH` (secret bcrypt hash; generate locally, never commit plaintext)
- `RESEND_API_KEY` (secret, required when `PROTOTYPE_MODE=false`)
- `RESEND_FROM_EMAIL` (verified Resend domain address)
- `ALLOWED_ORIGINS` (both Vercel URLs)

### Vercel (Customer & Admin projects)
- `VITE_API_URL=https://<your-render-service>.onrender.com`

## Verification Checklist
1. Check `GET /api/health` (`200`, `database: "connected"`) and `GET /api/ready` (`200`, `ready: true`).
2. Verify Vercel customer and admin builds succeed with `VITE_API_URL` configured.
3. Verify SPA rewrites (`vercel.json`) work on `/stay`, `/room-bookings`, `/orders`, `/profile`.
4. Confirm CORS allows both Vercel domains and blocks unknown origins.
5. Sign in to Admin Console with `ADMIN_USERNAME` and configured password.
6. Note: Render/Vercel auto-deploy hooks run on push to `origin/master`; confirm latest commit SHA in each dashboard after pushing.
