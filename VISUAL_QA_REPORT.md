# VISUAL QA REPORT — THE UTOPIA RESORT & RESTAURANT

**Audit Method:** Real headless Chromium automation via Playwright (`@playwright/test`) + direct visual inspection of captured PNG screenshots.  
**Date:** November 2026

---

## 1. Viewport & Route Matrix (50 Checks)

Every customer route (`/`, `/stay`, `/dining`, `/experiences`, `/weddings`, `/gallery`, `/contact`, `/profile`, `/cart`, `/myorders`) + Admin Console (`http://127.0.0.1:4174/`) was rendered and verified across all 5 required viewports:

| Viewport | Resolution | Overflow Check | Broken Images | Page Errors | Status |
| --- | --- | --- | --- | --- | --- |
| Desktop | `1440 × 900` | `scrollWidth <= 1440` | 0 | 0 | **PASS** |
| Laptop | `1280 × 800` | `scrollWidth <= 1280` | 0 | 0 | **PASS** |
| Tablet | `768 × 1024` | `scrollWidth <= 768` | 0 | 0 | **PASS** |
| Mobile | `390 × 844` | `scrollWidth <= 390` | 0 | 0 | **PASS** |
| Small Mobile | `360 × 800` | `scrollWidth <= 360` | 0 | 0 | **PASS** |

---

## 2. Visual Defects Caught & Fixed During Live Inspection

| Severity | Finding | Root Cause | Fix Applied | Re-Test |
| --- | --- | --- | --- | --- |
| **P1** | Broken dish thumbnails on empty `/cart` Chef's Suggestions | `Cart.jsx` only checked `startsWith('http')`, omitting relative `/assets/...` paths | Added `startsWith('/')` check in `Cart.jsx` & `FoodItem.jsx` | **PASS** |
| **P2** | `SIGN IN` link clipped at far right of Desktop Navbar (`1440px`) | 7 nav links + CTAs slightly exceeded `1280px` container width | Expanded `.royal-nav__inner` to `1380px` and tightened link gap/tracking | **PASS** |
| **P2** | Admin Dashboard `Total Sales` value (`₹690`) low contrast | `.admin-card` ivory background overrode `.metric-card--highlight` | Increased selector specificity `.admin-card.metric-card--highlight` | **PASS** |
| **P2** | Horizontal overflow (`391px > 360px`) on `/experiences` at `360 × 800` | Long button text combined with `white-space: nowrap` on `.h-btn` | Enabled wrapping on `.h-btn` (`max-width: 100%`) and shortened label | **PASS** |

---

## 3. Captured Screenshots Verified
- `home-desktop-1440.png` — Complete Utopia Resort palace building uncropped on right, crisp typography on left, zero salon text, full navbar visible.
- `contact-desktop-1440.png` & `contact-mobile-390.png` — Clean two-column/stacked hospitality layout, crisp visible inputs, labels, dividers, and balanced action buttons.
- `home-mobile-390.png`, `home-tablet-768.png`, `home-small-mobile-360.png`, `stay-desktop-1440.png`, `dining-desktop-1440.png`, `gallery-desktop-1440.png`, `admin-dashboard-1440.png`.
