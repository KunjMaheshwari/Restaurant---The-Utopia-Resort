# Environment Configuration Guide — The Utopia Resort & Restaurant

> **Never commit `.env` files, API keys, passwords, or database credentials.** Set real values only in protected hosting dashboards (Render / Vercel).

## 1. Environment Modes

| Mode | `PROTOTYPE_MODE` | `VITE_PROTOTYPE_MODE` | Behavior |
|---|---|---|---|
| **Development / Demo / Staging** | `true` (or unset — **safe default**) | `true` (or unset) | Demo banners active, emails gated to `prototype-preview`, `DEMO_CONTACT` allowed for review, real payments blocked. |
| **Production (Live Launch)** | `false` (explicitly set) | `false` (explicitly set) | Requires official contact env vars (`RESORT_CONTACT_PHONE`, `RESORT_CONTACT_EMAIL`, `RESORT_ADDRESS`) free of demo placeholders; live emails allowed only with verified credentials. |

## 2. Backend Environment Variables (Render)

### Required Always
- `DATABASE_URL` — Supabase PostgreSQL pooled runtime connection string
- `DIRECT_URL` — Supabase PostgreSQL direct connection string (Prisma migrations)
- `SUPABASE_URL` — Bare origin (`https://<project>.supabase.co`, no path suffix)
- `SUPABASE_ANON_KEY` — Public anon key (for JWT verification client)
- `SUPABASE_SERVICE_ROLE_KEY` — **Backend-only** privileged key (never expose to frontends)
- `SUPABASE_STORAGE_BUCKET` — `utopia-media`
- `FRONTEND_URL` — Deployed customer URL
- `ADMIN_URL` — Deployed admin URL
- `ALLOWED_ORIGINS` — Comma-separated CORS allowlist

### Required When `PROTOTYPE_MODE=false` (R-02 Safety Gate)
- `RESORT_BRAND_NAME` — Official property name (defaults to `THE UTOPIA RESORT`)
- `RESORT_CONTACT_PHONE` — Official verified phone number (cannot contain `00000 00000`)
- `RESORT_CONTACT_EMAIL` — Official verified email (cannot contain `example.com`)
- `RESORT_CONCIERGE_EMAIL` — Optional secondary official email
- `RESORT_ADDRESS` — Official verified address (cannot contain `Sample Heritage Highway`)
- `RESEND_API_KEY` — **Backend-only** Resend API key
- `RESEND_FROM_EMAIL` — Verified Resend sender email

### Business & Operations
- `DELIVERY_CHARGE_INR` — Server-side delivery fee in INR
- `TAX_RATE_PERCENT` — Server-side GST/tax percentage (confirm with accountant before launch)
- `ADMIN_EMAIL` — Optional env-provisioned admin allowlist email (Supabase Auth OTP)
- `ADMIN_NOTIFICATION_EMAIL` — Staff email receiving order/booking alerts

## 3. Frontend Environment Variables (Vercel — Customer & Admin)

Only public `VITE_*` variables are allowed in frontend bundles:
- `VITE_API_URL` — Deployed Render backend base URL (`https://restaurant-the-utopia-resort.onrender.com`)
- `VITE_SUPABASE_URL` — Bare origin (`https://<project>.supabase.co`, no `/rest/v1/` suffix)
- `VITE_SUPABASE_ANON_KEY` — Public anon key only
- `VITE_PROTOTYPE_MODE` — `true` (default safe state) until written management approval
