# Production & Responsive Playwright Automation Report

**Audit Date:** 2026-11-29  
**Browser:** Headless Chromium (`@playwright/test`)  

---

## 1. Live Production Playwright Audits (`before` vs `after`)

- **Targets:**
  - Customer: `https://the-utopia-resort-restaurant.vercel.app/`
  - Admin: `https://admin-restaurant-the-utopia-resort.vercel.app/`
- **Viewports Tested in Production:** `360×800`, `390×844`, `414×896`, `768×1024`, `1024×768`, `1280×800`, `1440×900`

| Check | Pre-Fix (`c466b27`) | Post-Fix (`a169e41`) |
| :--- | :---: | :---: |
| All 12 Customer Routes HTTP `200` + Reload | PASS | **PASS** |
| All 10 Admin Routes HTTP `200` + Login Gate | PASS | **PASS** |
| Zero Broken Images (`naturalWidth > 0`) | PASS | **PASS** |
| `Manrope` Font Loaded Globally | PASS | **PASS** |
| Zero Horizontal Overflow across all 7 Viewports | PASS | **PASS** |
| Zero Clipped Inputs & Zero `< 16px` Input Fonts | PASS | **PASS** |
| Customer & Admin Light/Dark Theme Toggle + Persistence | Missing (`false`) | **PASS (`true`)** |
| Gallery Lightbox Filter + `Escape` Close | Timing edge (`200ms`) | **PASS (`true`)** |
| Bogus `/api/food/list` SPA HTML Requests when `VITE_API_URL` unset | `40` requests | **`0` requests** |
| Uncaught Page JS Exceptions | `0` | **`0`** |

---

## 2. Full-Stack Local 9-Viewport Light & Dark Playwright Suite (`frontend/e2e/`)

- **Result:** **6 / 6 E2E Specs Passed (`100%`)**
- **Viewports:** `360×800`, `375×812`, `390×844`, `414×896`, `430×932`, `768×1024`, `1024×768`, `1280×800`, `1440×900`
- **Coverage:** 12 customer routes + 10 admin routes + Admin Login × 9 viewports × 2 themes (`Light` & `Dark`) = **414 viewport-theme-route combinations**, plus anti-FOUC pre-hydration check, `prefers-color-scheme` default, manual toggle & reload persistence, populated cart/UPI QR checkout, and Admin mobile drawer verification.

---

## 3. Captured Visual Evidence

Screenshots were captured and visually inspected for both live production (`prod-before-*`, `prod-after-*`) and full-stack Light/Dark E2E (`theme-light-*`, `theme-dark-*`) in the conversation QA artifacts directory (`prod-audit-screenshots/` and `qa-screenshots/`).
