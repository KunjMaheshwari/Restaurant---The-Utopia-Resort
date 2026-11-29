# Mobile & Desktop Visual QA Report

**Project:** The Utopia Resort & Restaurant (`frontend/` + `admin/`)  
**Audit Date:** 2026-11-29  
**Execution Mode:** Headless Chromium via Playwright (`npx playwright test`) + Direct Visual Screenshot Inspection

---

## 1. Viewport Matrix Tested

Every customer route (`12` routes) and every admin route (`10` routes + Admin Login) was programmatically audited across all **9 required viewports**:

1. `360 × 800` (Small Android Phone)
2. `375 × 812` (iPhone X / Mini)
3. `390 × 844` (iPhone 13 / 14 / 15)
4. `414 × 896` (iPhone XR / Plus)
5. `430 × 932` (iPhone Pro Max / Large Android)
6. `768 × 1024` (Tablet Portrait — iPad)
7. `1024 × 768` (Tablet Landscape — iPad)
8. `1280 × 800` (Compact Laptop)
9. `1440 × 900` (Standard Desktop)

---

## 2. Programmatic Assertions Passed on Every Viewport (207 Route × Viewport Checks)

- **Horizontal Overflow Check:** `document.documentElement.scrollWidth <= window.innerWidth + 1` → **100% PASS**
- **Typography Check:** Computed `font-family` on `body`, `h1`, `h2`, `h3`, `button`, `input`, `select`, `textarea`, `label` includes `Manrope` and excludes `Cormorant`, `Georgia`, `Times`, and `monospace` → **100% PASS**
- **Input Legibility & Zoom Prevention:** Every visible text `<input>`, `<select>`, and `<textarea>` has computed `font-size >= 16px` (`1rem`) and fits within `[0, window.innerWidth]` → **100% PASS**
- **Touch Target Sizing:** Interactive form controls and primary buttons maintain `>= 44px`–`48px` height → **100% PASS**
- **Image Integrity:** Every rendered `<img>` loads with `naturalWidth > 0` → **100% PASS**
- **Runtime Stability:** `0` uncaught `pageerror` exceptions across all workflows → **100% PASS**

---

## 3. Visual Screenshot Inspection Log & Refinements Made

Rendered screenshots were captured at `360×800`, `390×844`, and `1440×900` and visually inspected individually:

| Screen | Mobile (`360` / `390`) & Desktop (`1440`) Inspection Result | Visual Defect Caught & Fixed During QA |
|---|---|---|
| **Homepage (`/`)** | Balanced `Manrope` hero heading, crisp `Sign In` + `Cart` + `Menu` header on `360px` and `390px`, full-width CTAs, uncropped resort facade photo, clear Prototype Banner. | Verified clean on first pass. |
| **Stay (`/stay` + `#stay-inquiry`)** | Room spreads, amenities, booking strip, and 7-field Stay Inquiry form align cleanly with zero clipping. | **Caught & fixed:** `StayBookingBar` `Check-In`/`Adults` labels appeared dark brown on charcoal due to Vite CSS bundle specificity; scoped `.stay-booking-bar .stay-booking-field` to restore luminous gold labels and dark obsidian inputs. |
| **Dining (`/dining` + `#reservations`)** | Category pills scroll smoothly, `48px` search & sort controls stack cleanly, `36×36px` dish steppers are easy to tap, Table Reservation form renders with crisp `16px` date/time controls. | Verified clean on first pass. |
| **Authentication Modal** | `Password` / `Email OTP` tabs, `48px` inputs, password visibility button, and 6-digit `tabular-nums` OTP field fit comfortably within `390×844` and `360×800`. | Verified clean on first pass. |
| **Cart (`/cart`)** | Item thumbnails, `[- 1 +]` steppers, subtotals, Order Summary, and `Proceed to Checkout` CTA align cleanly. | **Caught & fixed:** Trash remove icon wrapped onto a 3rd row on mobile; pinned `.cart-row__remove` to Row 1 Col 3 for a compact 2-row card. |
| **Checkout (`/order` COD & UPI QR)** | Single-column delivery fields on mobile, clear COD & UPI QR radio cards, uncropped QR placeholder frame, and full-width `16px` UTR input. | **Caught & fixed:** Added `cartLoading` hydration guard in `StoreContext` + `PlaceOrder` so hard-refreshing `/order` never redirects prematurely. |
| **Contact (`/contact`)** | Property contact cards wrap long demo emails cleanly (`overflow-wrap: anywhere`), single-column message form, footer clears fixed Prototype Banner. | Verified clean on first pass. |
| **Profile & My Orders (`/profile`, `/myorders`)** | Guest Account card, Email Verified pill, UPI Verified order badges, UTR display, and full-width mobile action buttons render cleanly. | Replaced inline styles in `ProfilePage.jsx` & `MyOrders.jsx` with responsive CSS classes. |
| **Admin Dashboard (`/`)** | 2-column mobile KPI grid (`5-column` desktop), full-width mobile date filters, Popular Dishes, and Recent Activity feed. | **Caught & fixed:** Converted `Recent Orders` table on `Dashboard.jsx` to `list-table--responsive` so status badges never clip on `390×844`, and tightened `.admin-navbar__title` spacing next to `Sign Out`. |
| **Admin Drawer, Orders, Menu List & Add Dish** | Off-canvas mobile navigation drawer slides smoothly with backdrop; `Menu Items` and inquiry tables render as labeled mobile cards with working thumbnails; `Add Dish` form stacks cleanly. | **Caught & fixed:** Copied food thumbnails to `admin/public/assets/food/` to fix 404 images on `/list`, and extended responsive table-card breakpoint to `1080px` so `1024×768` has zero off-screen `<select>` controls. |
