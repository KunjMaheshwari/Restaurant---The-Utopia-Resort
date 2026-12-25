# Checkout Validation Test Matrix

| Scenario | Layer | Result | Evidence |
|---|---|---|---|
| Correct subtotal across multiple items & quantities | Backend | **Pass** | `backend/tests/pricing-and-checkout.test.js` |
| Delivery charge & zero-tax prototype config (`TAX_RATE_PERCENT=0`) | Backend | **Pass** | `backend/tests/pricing-and-checkout.test.js` |
| Non-zero tax calculation (`TAX_RATE_PERCENT=5`) | Backend | **Pass** | `backend/tests/pricing-and-checkout.test.js` |
| `/api/config/mode` exposes matching `pricing` config | Backend | **Pass** | `backend/tests/pricing-and-checkout.test.js` |
| Manipulated client-submitted `price` / `lineTotal` ignored | Backend | **Pass** | `backend/tests/pricing-and-checkout.test.js` |
| Empty cart, qty `0`, qty `51`, and unavailable dish rejected | Backend | **Pass** | `backend/tests/pricing-and-checkout.test.js` |
| Cart & Checkout render totals via shared `computeOrderTotals()` | Frontend | **Pass** | `frontend/src/tests/app.test.jsx` + `vite build` |
| Admin Orders & Dashboard revenue strictly counts `Verified` only | Backend / Admin | **Pass** | `orderController.js`, `dashboardService.js`, `admin.test.jsx` |
