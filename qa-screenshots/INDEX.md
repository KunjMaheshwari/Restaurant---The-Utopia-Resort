# Phase 7 Visual QA Screenshot Index

All screenshots were captured using **Playwright (Chromium headless)** against the local production builds (`frontend/dist` and `admin/dist`) with mocked API routes (zero production mutations, zero OTP requests sent).

## Customer Website (`qa-screenshots/customer/`)
- `homepage-desktop.png` — Homepage at `1440×900` (re-captured post-fix; verified navbar spacing, hero typography, double-rule frame)
- `homepage-mobile.png` — Homepage at `390×844`
- `stay-desktop.png` — Stay & Accommodation page at `1440×900`
- `stay-mobile.png` — Stay & Accommodation page at `390×844`
- `dining-desktop.png` — Dining & Menu page at `1440×900`
- `dining-mobile.png` — Dining & Menu page at `390×844`
- `gallery-desktop.png` — Gallery page at `1440×900` (re-captured post-fix; verified Cormorant Garamond section heading)
- `contact-desktop.png` — Contact page at `1440×900` (re-captured post-fix; verified Cormorant Garamond panel headings)

## Admin Console (`qa-screenshots/admin/`)
- `login-desktop.png` — Admin Login at `1440×900`
- `dashboard-desktop.png` — Dashboard at `1440×900`
- `dashboard-mobile.png` — Dashboard at `390×844`
- `orders-desktop.png` — Food Orders at `1440×900` (re-captured post-fix; verified 5-column KPI grid & `Cancelled: 0`)
- `reservations-desktop.png` — Table Reservations at `1440×900`
- `menu-management-desktop.png` — Menu Items CRUD table at `1440×900`
