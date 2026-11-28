# PROTOTYPE MODE DOCUMENTATION — THE UTOPIA RESORT & RESTAURANT

**Purpose**: This repository is currently configured in **Prototype / Demo Mode** (`PROTOTYPE_MODE=true` by default) for presentation and approval by The Utopia Resort management.

---

## 1. Centralized Prototype Configuration
Prototype mode is governed by three central config modules — **never scattered hardcoded values**:
- **Backend**: [backend/config/prototypeConfig.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/backend/config/prototypeConfig.js) (`isPrototypeMode()` returns `process.env.PROTOTYPE_MODE !== 'false'`). Exposed via `GET /api/config/mode` and `GET /api/health` (`prototypeMode: true`).
- **Customer Frontend**: [frontend/src/config/prototypeConfig.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/src/config/prototypeConfig.js) (`PROTOTYPE_MODE = import.meta.env.VITE_PROTOTYPE_MODE !== 'false'`), consumed by [resortInfo.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/src/config/resortInfo.js) and [PrototypeBanner.jsx](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/frontend/src/components/ui/PrototypeBanner.jsx).
- **Admin Console**: [admin/src/config/prototypeConfig.js](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/admin/src/config/prototypeConfig.js) (`PROTOTYPE_MODE = import.meta.env.VITE_PROTOTYPE_MODE !== 'false'`), rendered via `AdminPrototypeBanner` in [admin/src/App.jsx](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/admin/src/App.jsx).

> **Fail-Safe Default**: If `PROTOTYPE_MODE` / `VITE_PROTOTYPE_MODE` is omitted from environment variables, **Prototype Mode remains ACTIVE**. Production integrations cannot activate accidentally.

---

## 2. Visible Prototype Indicators
- **Customer Website**: Top heritage-styled banner (`#211C19` background, `#D6B77A` gold accent):
  > **DEMO WEBSITE — Prototype for The Utopia Resort** — *Illustrative sample information, pricing & demo inquiries only — no real booking or payment is made.*
- **Admin Console**: Matching top banner across login and authenticated dashboard:
  > **DEMO ADMIN CONSOLE — Prototype Mode for The Utopia Resort** — *Sample submissions & demonstration data only — no real guest communications or charges.*

---

## 3. Active Protections in Prototype Mode
| Integration / Capability | Behavior in Prototype Mode |
|---|---|
| **External Website / ResAvenue Redirects** | **Disabled** — All stay buttons route internally to `/stay#stay-inquiry` and open the internal sample stay inquiry form. Zero `theutopiaresort.com`, `resavenue.com`, `wa.me`, `maps.google`, or external PDF redirects. |
| **Email Delivery (SMTP)** | **Disabled** — `notificationService.js` always runs in `prototype-preview` mode even if SMTP env vars exist. Zero real emails are sent. |
| **Online Payments (Stripe)** | **Disabled** — `orderController.js` `getStripe()` returns `null` when `isPrototypeMode()` is `true`, blocking live card charges while Demo Cash on Delivery works end-to-end. |
| **Search Engine Indexing** | `<meta name="robots" content="noindex, nofollow" />` set in `frontend/index.html`. |
| **Interactive Demo Workflows** | Fully working against isolated demo DB: registration/login/logout, menu search & filtering, cart, COD checkout, order cancellation, table reservations & cancellation, stay inquiries, wedding inquiries, contact desk, and full admin management. |
