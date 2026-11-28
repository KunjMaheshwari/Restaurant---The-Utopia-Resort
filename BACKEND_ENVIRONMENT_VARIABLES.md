# BACKEND ENVIRONMENT VARIABLES — THE UTOPIA RESORT & RESTAURANT

Template file: [backend/.env.example](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/.env.example)  
Deployment blueprint: [render.yaml](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/render.yaml)

> **Security Rule**: Never commit real `.env` files, database passwords, JWT secrets, Stripe live keys, or SMTP app passwords to Git.

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `4000` | HTTP port bound by Express (`server.js`). |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production`. In `production`, enforces `JWT_SECRET.length >= 24` and hides error stack traces. |
| `MONGODB_URI` | **Yes** (non-test) | — | MongoDB Atlas connection string (e.g., `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/utopia-resort`). |
| `JWT_SECRET` | **Yes** | — | Secret used to sign/verify access tokens. Must be ≥ 24 characters in production (32+ random bytes recommended). |
| `JWT_EXPIRES_IN` | No | `7d` | Access token lifetime (e.g., `15m`, `1d`, `7d`). |
| `JWT_REFRESH_DAYS` | No | `30` | Refresh token lifetime in days (stored hashed in MongoDB). |
| `PASSWORD_RESET_MINUTES` | No | `15` | Password reset token expiration window in minutes. |
| `FRONTEND_URL` | Recommended | `http://localhost:5173` | Public customer website URL (used for CORS allowlist, Stripe redirect URLs, and email verification/reset links). |
| `ADMIN_URL` | Recommended | `http://localhost:5174` | Admin dashboard URL (added to CORS allowlist). |
| `ALLOWED_ORIGINS` | Recommended | Localhost dev ports | Comma-separated list of additional allowed CORS origins. |
| `DELIVERY_CHARGE_INR` | No | `50` | Flat server-side delivery charge in INR added to non-empty orders. |
| `TAX_RATE_PERCENT` | No | `0` | Optional restaurant GST percentage (0–50) computed server-side on order subtotal. |
| `STRIPE_SECRET_KEY` | Optional | — | Stripe secret key (`sk_test_...` / `sk_live_...`). If omitted, `/api/order/place` returns `503` while COD orders remain fully operational. |
| `STRIPE_WEBHOOK_SECRET` | Optional | — | Stripe webhook signing secret (`whsec_...`) for verifying `POST /api/order/webhook`. |
| `SMTP_HOST` | Optional | — | SMTP relay host (e.g., `smtp.gmail.com`). If omitted, notifications fall back cleanly to `mock-log`. |
| `SMTP_PORT` | Optional | `587` | SMTP port (`465` enables TLS `secure: true`). |
| `SMTP_USER` | Optional | — | SMTP authentication username. |
| `SMTP_PASS` | Optional | — | SMTP app password / credential. |
| `SMTP_FROM` | Optional | `THE UTOPIA RESORT <SMTP_USER>` | Sender header for outgoing hospitality emails. |
| `ADMIN_NOTIFICATION_EMAIL` | Optional | — | Resort operations email that receives copies of new inquiries and alerts when SMTP is active. |
| `ADMIN_NAME` | Seed CLI only | `Utopia Resort Admin` | Used only when running `npm run seed:admin`. |
| `ADMIN_EMAIL` | Seed CLI only | — | Initial admin email for `npm run seed:admin`. |
| `ADMIN_PASSWORD` | Seed CLI only | — | Initial admin password (min 8 chars) for `npm run seed:admin`. |
