# ENVIRONMENT VARIABLES — THE UTOPIA RESORT

All variables below match exact references in the codebase. Never commit `.env` files or expose backend secrets to Vite (`VITE_*`).

## Backend (`backend/.env` — Reference: `backend/.env.example`)
| Variable | Required in Prod | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Yes (`production`) | Enables strict JWT length validation and production logging |
| `PORT` | No (`4000`) | HTTP listen port (Render injects automatically) |
| `MONGODB_URI` | **Yes** | MongoDB Atlas production SRV URI (app refuses to boot if missing) |
| `JWT_SECRET` | **Yes** | 24+ character random signing key (32+ recommended) |
| `JWT_EXPIRES_IN` | No (`7d`) | JWT lifetime |
| `FRONTEND_URL` | **Yes** | Public customer URL for Stripe redirects & CORS |
| `ADMIN_URL` | **Yes** | Public admin console URL for CORS |
| `ALLOWED_ORIGINS` | Recommended | Comma-separated CORS origin allowlist |
| `DELIVERY_CHARGE_INR` | No (`50`) | Authoritative server-side delivery fee in INR |
| `STRIPE_SECRET_KEY` | For Card Pay | Stripe secret key (`sk_test_...` or `sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | For Card Pay | Stripe webhook signing secret (`whsec_...`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | Enables live Nodemailer SMTP; safely falls back to `mock-log` when omitted |
| `ADMIN_NOTIFICATION_EMAIL` | Optional | Admin alert inbox for new orders & inquiries |

## Customer Frontend (`frontend/.env` — Reference: `frontend/.env.example`)
| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | **Yes** | Public HTTPS URL of deployed backend API |

## Admin Console (`admin/.env` — Reference: `admin/.env.example`)
| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | **Yes** | Public HTTPS URL of deployed backend API |
