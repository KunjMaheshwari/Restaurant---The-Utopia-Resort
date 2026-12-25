# Phase 13 — Business Configuration & Content Finalisation Report

**Date:** 2026-12-25  
**Base Commit:** `854e5b6418b22fead5b5ec269134b93f2307bbac`  
**Mode:** `PROTOTYPE_MODE=true` (zero unapproved prices/policies activated, zero code behavior altered)

## 1. Key Audit Findings

1. **Centralized Config Architecture:** Static resort copy is cleanly centralized in `frontend/src/config/resortInfo.js` and `frontend/src/config/prototypeConfig.js` (zero needless CMS refactoring recommended). Dynamic entities (menu items, room categories, availability, bookings, orders, gallery) already live in Supabase PostgreSQL via Prisma.
2. **Real Asset Orientation Gap (`sips` measurement):** Of the 25 preview images under `frontend/public/assets/`, **20 are portrait `640×823` (`~0.78:1`)** — even when displayed inside landscape `16:10` / `4:3` containers (pool, banquet, weddings, restaurant, food, grounds). Only the 5 primary room images are landscape (`1280×883`). See `docs/ASSET_REPLACEMENT_TRACKER.md`.
3. **Real Pricing & Tax Display Gap (Launch Dependency):**
   - `frontend/src/Context/StoreContext.jsx:79` hardcodes `const deliveryCharge = 50;`.
   - `Cart.jsx` and `PlaceOrder.jsx` compute `subtotal + deliveryCharge` **without a tax line**.
   - `backend/services/orderService.js:145` computes `subtotal + taxAmount + deliveryCharge` using `process.env.TAX_RATE_PERCENT` (currently `0` in `render.yaml`).
   - **Action required before setting `TAX_RATE_PERCENT > 0`:** Fetch or expose the server-configured delivery fee and tax rate so frontend checkout totals match the backend's authoritative calculation identically.
4. **Hardcoded Sample Room Tariffs:** All 5 room tariffs in `resortInfo.js` (`₹7,500`, `₹5,800`, `₹6,400`, `₹4,500`, `₹8,200`) are explicitly labeled **Sample** and are not used for live billing.
5. **Missing Policy Routes:** No dedicated `/privacy`, `/terms`, or `/cancellation-policy` pages exist yet (legacy `LoginPopup.jsx` password form mentions *"terms of use & privacy policy"*).

## 2. Companion Deliverables

- [RESORT_CONTENT_INVENTORY.md](./RESORT_CONTENT_INVENTORY.md) — Every hardcoded business item classified (`Existing prototype content`, `Placeholder`, `Missing`, `Awaiting management approval`).
- [ASSET_REPLACEMENT_TRACKER.md](./ASSET_REPLACEMENT_TRACKER.md) — Exact measured dimensions, sizes, usage, and replacement priority for all 26 asset files (25 preview images + favicon).
- [MANAGEMENT_INPUT_REQUIREMENTS.md](./MANAGEMENT_INPUT_REQUIREMENTS.md) — Single concise intake worksheet for resort management.

## 3. Remaining Management Approvals & Production Blockers

- Complete Resend domain DNS verification (`VERIFIED_COUNT` currently `0` of `1`) and run one live 8-digit OTP login on both apps (**R-01**).
- Supply official contact info env vars (`RESORT_CONTACT_PHONE`, `RESORT_CONTACT_EMAIL`, `RESORT_ADDRESS`) prior to flipping `PROTOTYPE_MODE=false` (**R-02** hardened in code).
- Approve room tariffs, inventory, menu prices, `TAX_RATE_PERCENT`, `DELIVERY_CHARGE_INR`, and align frontend tax display (**R-03**).
- Supply legal/policy documents (**R-04**) and replace the 25 preview images (**R-05**).
- Upgrade Render from `plan: free` (**R-06**) and configure uptime/error monitoring + staging restore drill (**R-07**).
