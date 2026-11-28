# CUSTOMER APPLICATION E2E REPORT — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026  
**Execution Mode**: Live headed Chromium via Playwright (`npx playwright test --headed`) against live isolated backend (`http://127.0.0.1:4001`) and customer build (`http://127.0.0.1:4173`).

---

## 1. Customer Workflows Verified End-to-End

| Workflow | Endpoint(s) Exercised | Result |
|---|---|---|
| Homepage, Hero Tilt3D & ResAvenue Booking Link (`regCode=VGTT0420`) | `GET /` | ✅ Passed |
| Stay Inquiry Submission (`/stay`) | `POST /api/accommodation/inquiries` | ✅ Passed |
| Menu Load, Dish Search (`Paneer`), Cart Add/Increment (`/dining`) | `GET /api/food/list`, `POST /api/cart/add` | ✅ Passed |
| Customer Registration + Guest Cart Sync (`LoginPopup`) | `POST /api/user/register`, `POST /api/cart/get` | ✅ Passed |
| Cart Review & COD Checkout (`/cart` → `/order` → `/myorders`) | `POST /api/order/placecod`, `POST /api/order/userorders` | ✅ Passed (`₹690.00` verified) |
| Customer Order Cancellation (`/myorders`) | `POST /api/order/:id/cancel` | ✅ Passed (`Cancelled` badge verified) |
| Authenticated Table Reservation (`/dining`) | `POST /api/reservations` | ✅ Passed |
| Profile History & Reservation Cancellation (`/profile`) | `GET /api/user/me`, `GET /api/user/history`, `PATCH /api/reservations/:id/cancel` | ✅ Passed (`Status: cancelled` verified) |
| Wedding & Event Consultation Inquiry (`/weddings`) | `POST /api/events/inquiries` | ✅ Passed |
| Contact Form Submission (`/contact`) | `POST /api/contact` | ✅ Passed |
| Gallery Category Filter & Lightbox Keyboard Escape (`/gallery`) | Client-side UI + media loading | ✅ Passed |
| Sign Out & Server-Side JWT Revocation (`/profile`) | `POST /api/user/logout` | ✅ Passed |

---

## 2. Responsive & Browser QA (5 Viewports × 10 Routes = 50 Checks)
- **Viewports**: `1440×900` (Desktop), `1280×800` (Laptop), `768×1024` (Tablet), `390×844` (Mobile), `360×800` (Small Mobile).
- **Routes**: `/`, `/stay`, `/dining`, `/experiences`, `/weddings`, `/gallery`, `/contact`, `/profile`, `/cart`, `/myorders`.
- **Results**:
  - Horizontal overflow: **0 violations across all 50 checks**.
  - Broken images (`naturalWidth === 0`): **0 broken images**.
  - Unhandled browser `pageerror` exceptions: **0 errors**.
  - Mobile navigation drawer (`390×844`): Opened & closed cleanly.
  - Homepage 1440px Paint Metrics: `FCP = 60ms`, `DOM Interactive = 10ms`, `Load Event = 13ms`, `536 DOM nodes`.
- **Captured QA Screenshots**: Stored in conversation artifact directory (`home-desktop-1440.png`, `stay-desktop-1440.png`, `dining-desktop-1440.png`, `gallery-desktop-1440.png`, `contact-desktop-1440.png`, `home-tablet-768.png`, `home-mobile-390.png`, `contact-mobile-390.png`, `home-small-mobile-360.png`).
