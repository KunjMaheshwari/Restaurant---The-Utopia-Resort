# Supabase Deployment Guide

## 1. Obtaining Credentials from Supabase Dashboard
- **Project Settings → API**:
  - `Project URL` → `SUPABASE_URL` (backend) and `VITE_SUPABASE_URL` (frontend & admin)
  - `anon public` key → `SUPABASE_ANON_KEY` (backend) and `VITE_SUPABASE_ANON_KEY` (frontend & admin)
  - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (**backend Render ONLY — never Vercel**)
- **Project Settings → Database → Connection string**:
  - Transaction pooler (port `6543`, `?pgbouncer=true`) → `DATABASE_URL`
  - Direct connection (port `5432`) → `DIRECT_URL`

## 2. Environment Variables
- **Render (`utopia-resort-api`)**: `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (already declared with `sync: false` in `render.yaml`), plus existing `RESEND_API_KEY`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `PROTOTYPE_MODE=true`.
- **Vercel Customer & Admin**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`, `VITE_PROTOTYPE_MODE=true`.

## 3. Supabase Auth Redirect URLs & Email OTP SMTP
- **Redirect URLs**:
  - `http://localhost:5173`
  - `http://localhost:5174`
  - `https://the-utopia-resort-restaurant.vercel.app`
  - `https://admin-restaurant-the-utopia-resort.vercel.app`
- **Custom SMTP (Resend)**:
  - Host: `smtp.resend.com`
  - Port: `465` (SSL) or `587` (STARTTLS)
  - Username: `resend`
  - Password: `<RESEND_API_KEY>`
  - Sender email: verified domain sender in Resend
- **Email OTP Settings**:
  - Expiry: `300` seconds (5 minutes)
  - Include `{{ .Token }}` in Magic Link / OTP email template for 6-digit code entry.
