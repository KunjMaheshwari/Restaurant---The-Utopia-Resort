# Phase 14 — Pricing, Tax & Checkout Consistency Report

**Date:** 2026-12-25  
**Base Commit:** `ddfe3834637fdc89d5b49ed1cf50622571f29afd`  
**Mode:** `PROTOTYPE_MODE=true` (zero GST/pricing invented; live payments remain disabled)

## 1. Exact Files Changed

- `backend/config/prototypeConfig.js` — Added `getPricingConfig()` and exposed `pricing` (`currency`, `currencySymbol`, `deliveryChargeInr`, `taxRatePercent`, `authoritativeSource: 'server'`) via `GET /api/config/mode`.
- `frontend/src/Context/StoreContext.jsx` — Replaced hardcoded `const deliveryCharge = 50;` with backend-fetched `deliveryCharge` & `taxRatePercent` from `/api/config/mode`, plus shared `computeOrderTotals(subtotal)` matching `backend/services/orderService.js`.
- `frontend/src/pages/Cart/Cart.jsx` — Uses `computeOrderTotals(subtotal)` and renders `Tax (X%)` automatically whenever `taxRatePercent > 0`.
- `frontend/src/pages/PlaceOrder/PlaceOrder.jsx` — Uses `computeOrderTotals(subtotal)` and renders `Tax (X%)` automatically whenever `taxRatePercent > 0`.
- `backend/tests/pricing-and-checkout.test.js` (new) — Verifies subtotal, quantities, delivery fee, zero-tax prototype mode, non-zero tax calculation, `/api/config/mode` parity, manipulated client price rejection, invalid quantities, and unavailable dishes.
- `docs/PRICING_CALCULATION_SPECIFICATION.md` & `docs/CHECKOUT_VALIDATION_TEST_MATRIX.md` (new).

## 2. Financial Calculation Architecture

- **Authoritative source:** `backend/services/orderService.js` (`buildAuthoritativeOrderItems()`). Client prices, subtotals, and totals are **always ignored**.
- **Display parity:** `GET /api/config/mode` exposes the exact server `DELIVERY_CHARGE_INR` and `TAX_RATE_PERCENT` values consumed by `StoreContext.computeOrderTotals()`, so `Cart` and `PlaceOrder` match the server total line-for-line.
- **Revenue safety:** Admin `Orders` and `Dashboard` continue counting **only** `paymentStatus === 'Verified'` as collected revenue.

## 3. Remaining Business Approvals

- Official approved menu prices, `TAX_RATE_PERCENT` (currently `0`), and `DELIVERY_CHARGE_INR` (currently `50`) from resort management / accountant.
- Complete Resend domain verification (`VERIFIED_COUNT=0`) and live 8-digit OTP QA before launch.
