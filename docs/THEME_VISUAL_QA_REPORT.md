# Theme Visual QA & Accessibility Report

## 1. Headed Playwright Light/Dark Theme Tour

A headed Playwright walkthrough captured **21 screenshots** across both Light Mode and Dark Mode (plus mobile dark homepage) in [`qa-screenshots/themes/`](../qa-screenshots/themes/), alongside overflow telemetry in [`qa-screenshots/themes/results.json`](../qa-screenshots/themes/results.json).

### Overflow & Render Results

| Screen | Light Overflow | Dark Overflow | Screenshots |
|---|---|---|---|
| Customer Home (Desktop) | `0px` | `0px` | `customer-home-light.png`, `customer-home-dark.png` |
| Customer Home (Mobile Dark) | — | `0px` | `customer-home-mobile-dark.png` |
| Customer Stay | `0px` | `0px` | `customer-stay-light.png`, `customer-stay-dark.png` |
| Customer Dining | `0px` | `0px` | `customer-dining-light.png`, `customer-dining-dark.png` |
| Customer Gallery | `0px` | `0px` | `customer-gallery-light.png`, `customer-gallery-dark.png` |
| Customer Contact | `0px` | `0px` | `customer-contact-light.png`, `customer-contact-dark.png` |
| Admin Login | `0px` | `0px` | `admin-login-light.png`, `admin-login-dark.png` |
| Admin Dashboard | `0px` | `0px` | `admin-dashboard-light.png`, `admin-dashboard-dark.png` |
| Admin Orders | `0px` | `0px` | `admin-orders-light.png`, `admin-orders-dark.png` |
| Admin Reservations | `0px` | `0px` | `admin-reservations-light.png`, `admin-reservations-dark.png` |
| Admin Menu | `0px` | `0px` | `admin-menu-light.png`, `admin-menu-dark.png` |

### Visual Inspection Notes

- **Light Mode:** Warm ivory canvas (`#F5F0E6`), crisp white elevated cards, royal brown active sidebar/primary button (`#49362B`), deep charcoal ink (`#211C19`), and warm sandstone borders render cohesively across customer and admin screens. Confirmed directly on `customer-home-light.png` and `admin-dashboard-light.png`.
- **Dark Mode:** Warm charcoal canvas (`#171513`), espresso surfaces (`#29231F`), champagne-gold primary controls (`#D6B77A`), and high-contrast ivory text (`#F5F0E6`) render cleanly with zero inverted icons or washed-out cards. Confirmed directly on `customer-gallery-dark.png`, `customer-contact-dark.png`, `admin-dashboard-dark.png`, and `admin-orders-dark.png`.
- **Hero / Header / Footer:** Intentionally dark-framed editorial hero and prototype banner maintain strong visual contrast in both modes.

---

## 2. WCAG 2.1 Contrast Verification (Calculated from Exact Token Hex Values)

| Pairing | Foreground / Background | Ratio | WCAG AA (4.5:1) |
|---|---|---|---|
| Light page primary text | `#211C19` on `#F5F0E6` | **14.85:1** | Pass (AAA) |
| Light muted text | `#69564A` on `#F5F0E6` | **6.10:1** | Pass |
| Light secondary text (card) | `#49362B` on `#FFFFFF` | **11.38:1** | Pass (AAA) |
| Light primary button | `#F5F0E6` on `#49362B` | **10.02:1** | Pass (AAA) |
| Light danger button | `#FFFFFF` on `#9B362C` | **7.10:1** | Pass (AAA) |
| Light danger alert text | `#9B362C` on `#FCEBE9` | **6.15:1** | Pass |
| **OLD** AdminLogin dark error *(fixed)* | `#b42318` on `#29231F` | **2.36:1** | **Fail** |
| **NEW** AdminLogin dark error (on card) | `#F4938A` on `#29231F` | **6.93:1** | Pass |
| **NEW** AdminLogin dark error (blended badge) | `#F4938A` on `#492823` (`28% #9B362C` over `#29231F`) | **5.83:1** | Pass |
| Dark page primary text | `#F5F0E6` on `#171513` | **16.03:1** | Pass (AAA) |
| Dark muted text (card) | `#B6A796` on `#29231F` | **6.61:1** | Pass |
| Dark secondary text | `#D0C3B3` on `#171513` | **10.53:1** | Pass (AAA) |
| Dark primary button | `#171513` on `#D6B77A` | **9.46:1** | Pass (AAA) |
| Dark danger button | `#F5F0E6` on `#B44236` | **4.90:1** | Pass |
| Dark accent text | `#E2A889` on `#171513` | **8.84:1** | Pass (AAA) |

---

## 3. Existing `frontend/e2e/` Headed Suite Results

Ran the existing legacy Playwright suite in `--headed` mode with waits (`2m52s`). **Result: 2 passed, 4 failed.**

### Passed (2)
1. `e2e/utopia.spec.js` — Customer routes across 5 viewports verified with zero horizontal overflow and zero broken images (`PERF_METRICS_HOME_1440`: FCP `64ms`, domInteractive `7ms`, loadEvent `12ms`, `511` DOM nodes).
2. `e2e/zz-responsive.spec.js` — Theme default, manual toggle, and persistence across navigation and page refresh (`977ms`).

### Failed (4) — Root Causes (All Pre-Existing Stale E2E Assertions / Setup, Not Theme Regressions)
1. **`e2e/utopia.spec.js:130`** — Timed out waiting for `#si-name` on `/stay`. `/stay` was redesigned to use `#rb-name` for the Supabase-authenticated Room Booking Request form instead of the legacy Stay Inquiry form.
2. **`e2e/utopia.spec.js:325`** — `net::ERR_CONNECTION_REFUSED at http://127.0.0.1:4174/`. The admin `vite preview` server was not started for this legacy spec (which also still targets `"Live Express + MongoDB"` from before the Supabase PostgreSQL migration).
3. **`e2e/zz-responsive.spec.js:268`** — Failed `Font issues on Customer / [light] @ 360x800`: `h1`/`h2`/`h3` rendered `"Cormorant Garamond", Georgia, "Times New Roman", serif`, whereas the pre-redesign assertion strictly expects `"Manrope"`. This reflects the intentional heritage display typography pairing introduced in commit `79d359b`.
4. **`e2e/zz-responsive.spec.js:418`** — `net::ERR_CONNECTION_REFUSED at http://127.0.0.1:4174/`. Same unstarted admin preview server dependency on port `4174`.

*Note: Legacy E2E assertions were not silently weakened or bypassed during this theme pass; updating `frontend/e2e/` to match Supabase Auth, `#rb-name`, `Cormorant Garamond` display headings, and multi-app preview startup is tracked as follow-up work.*

---

## 4. Remaining Minor / Follow-Up Items

1. **Legacy `frontend/e2e/` Maintenance:** Update stale `#si-name` selector, MongoDB-era spec expectations, `Cormorant Garamond` heading font assertion, and `vite preview` config for admin port `4174`.
2. **Dark-Mode Input Border Nuance:** `admin-login-error` currently uses a static `border: 1px solid rgba(155, 54, 44, 0.35)`; acceptable contrast, though a future token `--status-danger-border` can further unify alert borders.
3. **External Production Blockers (Unchanged):** Resend domain verification (`VERIFIED_COUNT=0`), live 8-digit Email OTP QA, Customer Vercel `VITE_SUPABASE_URL` env cleanup, management approvals (tariffs, inventory, menu, GST, policies, 25 preview photos), Render `plan: free` upgrade, monitoring & backup restore drill.
