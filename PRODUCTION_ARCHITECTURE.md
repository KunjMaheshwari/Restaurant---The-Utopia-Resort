# PRODUCTION ARCHITECTURE — THE UTOPIA RESORT & RESTAURANT

## Recommended Production Topology

```
Customer Browser (HTTPS)                  Admin Browser (HTTPS)
        │                                          │
        ▼                                          ▼
Vercel (Customer App: frontend/)          Vercel (Admin App: admin/)
the-utopia-resort-restaurant.vercel.app   utopia-resort-admin.vercel.app
  - SPA rewrites (frontend/vercel.json)     - SPA rewrites + noindex (admin/vercel.json)
  - Code-split chunks + local assets        - RBAC AdminLogin gate
        │                                          │
        └──────────────────┬───────────────────────┘
                           ▼ HTTPS (CORS Allowlisted)
                Render Web Service (backend/)
                render.yaml · Node 20 · /api/health
                  - Express + Helmet + Rate Limiting + Compression
                  - Graceful SIGTERM shutdown + DB retry
                  - Stripe Checkout + Signed Webhook (/api/order/webhook)
                  - Nodemailer SMTP (or safe mock-log fallback)
                           │
                           ▼ TLS (SRV)
                  MongoDB Atlas (Production Cluster)
                  - Dedicated production database
                  - Automated snapshots + PITR
```

## Infrastructure Status Breakdown

| Component | Current Status | Action Required |
| --- | --- | --- |
| Customer Frontend (Vercel) | **Already Configured** (`the-utopia-resort-restaurant.vercel.app`) | Auto-deploys `frontend/vercel.json` on push; set `VITE_API_URL` to production backend URL |
| Admin Console (Vercel) | **Requires Configuration** | Create separate Vercel project pointing to `admin/` with `VITE_API_URL` |
| Backend API (Render) | **Requires Configuration** | Connect GitHub repo to Render using `render.yaml` and set `sync: false` secrets |
| MongoDB Atlas | **Requires Credentials** | Provision dedicated production DB user & URI; rotate any legacy dev credentials |
| Stripe Card Payments | **Requires Owner Authorization & Credentials** | Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` |
| SMTP Email Notifications | **Requires Credentials** | Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`; otherwise runs safely in `mock-log` mode |
| Custom Domain & DNS | **Requires Owner Action** | Point subdomain (e.g. `order.theutopiaresort.com`) only after owner DNS authorization |
