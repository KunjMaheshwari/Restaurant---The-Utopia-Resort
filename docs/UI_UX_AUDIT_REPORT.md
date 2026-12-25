# UI/UX Audit Report — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Base Commit:** `d041e3f` (`origin/master`)  
**Applications Audited:** Customer Website (`frontend/`) and Admin Console (`admin/`)

## 1. Executive Summary

The existing Utopia Resort & Restaurant applications already implement a strong **Contemporary Indian Heritage Luxury** foundation: warm sandstone (`#C6A77B`), ivory (`#F5F0E6`), antique gold (`#D6B77A`), royal brown (`#49362B`), deep charcoal (`#211C19`), terracotta (`#A65E43`), and pool blue (`#91C9D5`), with full Light and Dark themes (`[data-theme="light" | "dark"]`), responsive fluid type scaling (`clamp()`), `44px+` touch targets, `prefers-reduced-motion` support, and Framer Motion (`motion/react`) animations.

## 2. Strengths Preserved

- Complete semantic color token system across both `frontend/src/styles/tokens.css` and `admin/src/index.css`.
- Responsive editorial homepage with clear chapters: Hero, Stay Booking Bar, Architectural Intro, 5 Room Categories, Pure Vegetarian Dining, Swimming Pool Sanctuary, Royal Weddings & Banquets, Gallery Preview, and Location/Concierge.
- Dedicated pages for `/stay`, `/dining`, `/experiences`, `/weddings`, `/gallery`, `/contact`, `/profile`, `/cart`, `/order`, `/myorders`, `/verify`.
- Full Admin Console covering Dashboard, Room Bookings, Add/List Menu, Food Orders, UPI Payments, Reservations, Events, Stay Inquiries, Contacts, and Customers.
- Lightweight local WebP/JPG assets under `frontend/public/assets/`.
- Lazy-loaded routes via `React.lazy()` and `Suspense` in `frontend/src/App.jsx`.
- Prototype safeguards (`PROTOTYPE_MODE=true`) and demo notices clearly surfaced in both apps.

## 3. Issues Identified & Prioritized

| Priority | Area | Issue | Status |
|---|---|---|---|
| **High** | Typography | Both apps mapped `--font-display` to Manrope (`var(--font-sans)`), missing editorial contrast between display headlines and UI body copy expected of a heritage luxury brand. | **Fixed** — Paired **Cormorant Garamond** (`500, 600, 700`) for `--font-display` with **Manrope** (`400–800`) for `--font-sans` / `--font-body`. |
| **High** | Photography Honesty | Homepage gallery preview caption stated *"Authentic photography of our architecture..."* despite prototype/placeholder imagery being used. | **Fixed** — Updated copy to *"Curated preview imagery showcasing heritage-inspired architecture, rooms, pure vegetarian dining, swimming pool, and celebration spaces."* |
| **Medium** | Asset Governance | No single replacement guide mapped every file in `frontend/public/assets/` to its recommended dimensions, aspect ratio, and format. | **Fixed** — Created `docs/ASSET_REPLACEMENT_GUIDE.md`. |
| **Medium** | Design Documentation | No standalone design system doc covering shared tokens across Customer and Admin apps. | **Fixed** — Created `docs/DESIGN_SYSTEM.md`. |
| **High (Prev. Phase)** | Auth API Headers | 15 Customer API call sites lacked `Authorization: Bearer <token>`, breaking cart, checkout, and order history after Supabase Auth login. | **Fixed in `d041e3f`**. |
| **High (Prev. Phase)** | OTP UX & Limits | OTP input was capped at 6 digits (Supabase sends 8), lacked paste sanitization, lacked double-click `useRef` guard, and lost cooldown on remount. | **Fixed in `800fcff` & `072fdfc`**. |
| **Low (Future)** | Bundle Splitting | Vite warns about `admin` main chunk exceeding 500 kB (`581.58 kB` gzip `165.06 kB`). | Recommended: lazy-load heavy Admin pages via `React.lazy()`. |
