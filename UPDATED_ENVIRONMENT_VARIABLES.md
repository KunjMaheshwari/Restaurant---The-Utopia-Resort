# Updated Environment Variables — Supabase Exclusive Stack

See [backend/.env.example](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/.env.example), [frontend/.env.example](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/.env.example), [admin/.env.example](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/admin/.env.example), and [render.yaml](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/render.yaml).

## Backend (Render — `utopia-resort-api`)
| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Supabase PostgreSQL Session Pooler (port `5432`) or Transaction Pooler (port `6543` + `?pgbouncer=true`) |
| `DIRECT_URL` | Yes | Supabase Direct PostgreSQL URL (port `5432`) for Prisma migrations |
| `SUPABASE_URL` | Yes | Supabase Project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase Publishable / Anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Backend-only** secret key (Storage uploads + server admin ops) |
| `SUPABASE_STORAGE_BUCKET` | No | Default `utopia-media` |
| `RESEND_API_KEY` | For live email | **Backend-only** Resend API key |
| `RESEND_FROM_EMAIL` | For live email | Verified Resend sender domain |
| `ADMIN_EMAIL` | Recommended | Seeded admin allowlist email (Supabase Email OTP login) |
| `PROTOTYPE_MODE` | No | Defaults to `true` |
| `ALLOWED_ORIGINS` | Yes (prod) | Both Vercel app origins |

## Frontends (Vercel — Customer & Admin)
| Variable | Required | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase Publishable / Anon key (**never** service-role key) |
| `VITE_API_URL` | Yes (prod) | Render backend base URL |
| `VITE_PROTOTYPE_MODE` | No | Defaults to `true` |

## Retired Variables (Safe to Remove from Render After Redeploy)
`MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_DAYS`, `PASSWORD_RESET_MINUTES`, `OTP_EXPIRY_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_PASSWORD`.
