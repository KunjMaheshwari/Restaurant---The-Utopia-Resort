# Phase 7 — Complete Application Visual QA & Production Readiness Report

**Date:** 2026-12-25  
**Base Commit:** `b8a09fcb940105dbbade2e73e07459fd37bf28ea`  
**Browser Engine:** Playwright Chromium (headless), `@playwright/test` (`frontend/node_modules`)  
**Target Tested:** Local production builds (`frontend/dist` & `admin/dist`) with mocked API routes + non-authenticated live HTTP availability checks on deployed URLs.

## 1. Live Service Availability (Read-Only HTTP Checks)

- Customer (`https://the-utopia-resort-restaurant.vercel.app/`): **`HTTP/2 200`**
- Admin (`https://admin-restaurant-the-utopia-resort.vercel.app/`): **`HTTP/2 200`**
- Backend (`https://restaurant-the-utopia-resort.onrender.com/api/health`): **`200 OK`** (`database: "postgresql_connected"`, `orm: "prisma"`, `auth: "supabase_auth"`, `prototypeMode: true`)

## 2. Viewports Audited

Automated Playwright sweeps tested **all 7 requested viewports** across 7 Customer routes (`/`, `/stay`, `/dining`, `/experiences`, `/weddings`, `/gallery`, `/contact`) and 5 Admin routes (`/`, `/orders`, `/reservations`, `/list`, `/room-bookings`):
- `375×812` · `390×844` · `430×932` · `768×1024` · `1024×768` · `1440×900` · `1920×1080`

## 3. Defects Found via Actual Visual Inspection & Fixed

| Severity | Defect | Root Cause | Fix Applied | Verified Post-Fix |
|---|---|---|---|---|
| **P1** | Desktop Navbar brand text overlapped `HOME` / `STAY` on `1440×900` | `.royal-nav__brand` had `flex-shrink: 1` while brand + uppercase links + CTAs exceeded container width | Set `.royal-nav__brand { flex-shrink: 0 }`, tightened `.royal-nav__links` (`gap: 0.9rem`, `0.72rem`), `.royal-nav__brand-name` (`1.08rem`), raised mobile breakpoint to `1280px` | **Confirmed fixed** in `homepage-desktop.png`, `gallery-desktop.png`, `contact-desktop.png` |
| **P1** | Admin `/orders` (and `/room-bookings`) KPI cards rendered as unstyled stacked strips | Lazy-loading `Dashboard.jsx` in Phase 6 code-split `Dashboard.css` out of the main bundle | Moved shared `.dashboard-filter-bar`, `.metrics-grid`, and `.metric-card*` globally to `admin/src/index.css`; removed duplicate rules from `Dashboard.css` | **Confirmed fixed** in `orders-desktop.png` (clean 5-column grid + highlighted revenue card) |
| **P2** | Customer `.section-heading__title` and `.contact-panel-title` still rendered in Manrope | Hardcoded `font-family: var(--font-sans)` | Switched both to **Cormorant Garamond** (`var(--font-display)`) | **Confirmed fixed** in `gallery-desktop.png` & `contact-desktop.png` |
| **P3** | `Cancelled` KPI card rendered blank when `cancelledOrders` was omitted | Missing nullish fallback in `Orders.jsx` | Added `analytics.cancelledOrders ?? 0` | **Confirmed fixed** in `orders-desktop.png` (`0`) |

## 4. Automated DOM, Console, Network & Accessibility Findings

From `qa-screenshots/qa-results.json` across both full Playwright sweeps:
- **Horizontal overflow (`scrollWidth > innerWidth`):** `0` across all 7 viewports and all 12 routes
- **Broken images (`naturalWidth === 0`):** `0`
- **Unlabeled buttons:** `0`
- **Unlabeled inputs:** `0`
- **Uncaught JavaScript exceptions (`pageerror`):** `0`
- **Failed network requests:** `0`
- **Console errors:** 2 unique expected local-preview warnings (`VITE_API_URL is not configured for this production build` — caused by serving `dist/` built without a shell `VITE_API_URL`; Vercel injects this at deploy time).

## 5. Full Test, Lint & Build Results (Post-Fix)

| Package | Test Suite | ESLint | Build |
|---|---|---|---|
| `backend/` | **4/4 files, 18/18 tests passed** | N/A | N/A |
| `frontend/` | **6/6 files, 29/29 tests passed** | **0 warnings** | **Succeeded** (`1.06s`, `index-DjnpzweL.js` `320.22 kB`) |
| `admin/` | **3/3 files, 15/15 tests passed** | **0 warnings** | **Succeeded** (`824ms`, `index-CC58g9-S.js` `503.55 kB` + lazy route chunks) |

## 6. Screenshot Evidence

All **14 screenshots** are stored under `qa-screenshots/` and indexed in `qa-screenshots/INDEX.md`. Post-fix screenshots (`homepage-desktop.png`, `gallery-desktop.png`, `contact-desktop.png`, `orders-desktop.png`) were directly inspected to confirm all P1/P2/P3 fixes.

## 7. Remaining Limitations & Readiness Assessment

- **Live OTP email authentication** remains paused pending Supabase hourly rate-limit reset and Resend sender domain verification.
- **Admin main bundle** (`503.55 kB` due to `@supabase/supabase-js` + React vendor) is healthy and route-split across 11 lazy chunks.
- **Overall readiness:** Ready for stakeholder prototype review (`PROTOTYPE_MODE=true`). Do **not** disable prototype safeguards until resort management approves live pricing, inventory, and Resend domain verification.
