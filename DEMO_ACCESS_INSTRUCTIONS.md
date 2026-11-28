# DEMO ACCESS INSTRUCTIONS — THE UTOPIA RESORT PROTOTYPE

> **Security Policy**: No real credentials or hardcoded passwords are stored in this repository. Demo administrator credentials must be provisioned via environment variables during deployment.

---

## 1. Customer Prototype Access
- **URL**: `https://the-utopia-resort-restaurant.vercel.app/` *(once redeployed from `master` with Root Directory = `frontend`)*
- **How to Explore**:
  - Browse Home, Stay, Dining, Experiences, Weddings, Gallery, and Contact without signing in.
  - Click **Sign In → Create an account** to register a synthetic test guest account (e.g., `reviewer@example.com`) and test cart persistence, Demo Cash on Delivery checkout, order cancellation, table reservation history, and sign-out.
  - All prices, contact numbers (`+91 00000 00000`), and inquiries are clearly marked demonstration data.

---

## 2. Admin Console Demo Access
- **URL**: `https://<your-vercel-admin-domain>` *(once deployed as a separate Vercel project with Root Directory = `admin`)*
- **RBAC Protection**: Regular customer accounts are strictly blocked (`403`) from signing into the Admin Console.
- **Provisioning the Demo Administrator (One-Time Setup)**:
  Run from a secure terminal pointing at the **prototype** MongoDB Atlas URI:
  ```bash
  cd backend
  MONGODB_URI="<prototype-atlas-uri>" \
  PROTOTYPE_MODE=true \
  DEMO_ADMIN_EMAIL="admin@theutopiaresort.example.com" \
  DEMO_ADMIN_PASSWORD="<choose-strong-12-plus-char-demo-password>" \
  npm run seed:demo
  ```
  Share the provisioned email and temporary password privately with resort management (never commit them to Git).

---

## 3. Resetting Demo Credentials & Refreshing Sample Data
- **Rotate Demo Admin Password**: Re-run `npm run seed:demo` (or `npm run seed:admin`) with the same `DEMO_ADMIN_EMAIL` and a new `DEMO_ADMIN_PASSWORD`. Existing admin sessions remain protected by RBAC; ask the admin to use **Sign Out** (or reset password) to invalidate prior JWTs.
- **Re-seed Sample Data Safely**: `npm run seed:demo` is **idempotent** — running it multiple times restores any missing synthetic menu items, orders, reservations, stay inquiries, wedding inquiries, and contact messages without creating duplicates.
- **Safety Guard**: `npm run seed:demo` automatically aborts if `PROTOTYPE_MODE=false`, preventing accidental synthetic data injection into production.
