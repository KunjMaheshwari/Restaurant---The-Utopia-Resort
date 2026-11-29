# Production API & Backend Validation Audit

**Audit Date:** 2026-11-29  
**Render Blueprint Target (`render.yaml`):** `utopia-resort-api` (`https://utopia-resort-api.onrender.com`)  
**Discovered Legacy Render Service:** `https://restaurant-the-utopia-resort.onrender.com`  

---

## 1. Live Cloud Backend Discovery

| Endpoint Probed | HTTP Status | Observed Response | Finding |
| :--- | :---: | :--- | :--- |
| `https://utopia-resort-api.onrender.com/api/health` | `404` (`x-render-routing: no-server`) | `Not Found` | Blueprint service name not yet provisioned |
| `https://restaurant-the-utopia-resort.onrender.com/` | `200` | `API Working` | **Legacy pre-redesign Express server** is still serving traffic |
| `https://restaurant-the-utopia-resort.onrender.com/api/health` | `404` | `Cannot GET /api/health` | Newer backend deploy failed startup on Render due to missing `MONGODB_URI` |
| `https://restaurant-the-utopia-resort.onrender.com/api/food/list` | `200` | Legacy `Veg Salad` / `Greek Salad` JSON | Confirms Render is serving older commit; **not modified or seeded** during this audit |

---

## 2. Backend API Endpoint Verification (Isolated MongoDB Test Suite — `74/74` Passed)

| Endpoint Group | Endpoints Verified | HTTP Codes & Persistence | Scope |
| :--- | :--- | :--- | :--- |
| Health & Readiness | `GET /api/health` | `200` (`database: "connected"`, `prototypeMode: true`) when connected; `503` when disconnected | Isolated Test DB |
| Auth & Email OTP | `POST /api/user/register`, `/login`, `/admin/login`, `/request-otp`, `/verify-otp`, `/refresh`, `/logout`, `GET /api/user/me`, `/profile`, `/history` | `200`/`201`, `400`, `401`, `403`, `429` cooldown verified; OTP never returned in API JSON | Isolated Test DB |
| Menu & Cart | `GET /api/food/list`, `POST /api/food/add`, `PATCH /api/food/:id`, `DELETE /api/food/:id`, `POST /api/cart/add`, `/remove`, `/get`, `/clear` | Unavailable dishes blocked (`400`); cart persisted in MongoDB | Isolated Test DB |
| Orders & Direct UPI QR | `POST /api/order/placecod`, `/placeupi`, `/:id/upi-payment`, `/:id/cancel`, `POST /api/order/status`, `GET /api/order/list`, `/analytics`, `/upi/pending`, `PATCH /api/order/:id/upi/verify`, `/reject` | Duplicate UTR blocked (`409`); COD vs verified UPI vs pending UPI revenue strictly separated | Isolated Test DB |
| Hospitality Modules | `POST/GET/PATCH` `/api/reservations`, `/api/accommodation/inquiries`, `/api/events/inquiries`, `/api/contact` | Duplicate reservation `409`, past-date validation `400`, honeypot spam silently ignored (`200`, not persisted) | Isolated Test DB |
| Admin Management | `GET /api/admin/dashboard`, `GET /api/admin/customers`, `GET /api/admin/customers/:id`, `PATCH /api/admin/customers/:id/status` | RBAC `403` for non-admins; dashboard metrics match underlying collections | Isolated Test DB |
