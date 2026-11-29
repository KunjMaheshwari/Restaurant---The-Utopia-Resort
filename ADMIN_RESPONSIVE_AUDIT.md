# Admin Console Responsive & Usability Audit

**Project:** The Utopia Resort & Restaurant — Admin Console (`admin/`)  
**Audit Date:** 2026-11-29  
**Live Deployment:** `https://admin-restaurant-the-utopia-resort.vercel.app/`

---

## 1. Admin Usability Issues Identified & Resolved

1. **Navigation on Mobile & Tablet (`Navbar.jsx`, `Sidebar.jsx`, `App.jsx`):**
   - *Before:* On `<= 820px`, the 10-item sidebar collapsed into a cramped horizontal scroll strip at the top of every page, consuming vertical space and hiding off-screen links. On `1024×768`, the fixed `235px` sidebar squeezed 6–7 column tables (`Events`, `Payments`, `Customers`), pushing rightmost `<select>` controls outside the viewport.
   - *After:* Implemented a collapsible off-canvas mobile/tablet navigation drawer (`<= 1080px`) toggled by an accessible `44×44px` menu button (`aria-expanded`, `aria-label="Open navigation menu"`), complete with backdrop click-to-close, explicit drawer close button, and automatic route-change dismissal, while preserving the persistent `245px` left rail on `1280px+` desktops.

2. **Global `Manrope` Typography & Shared Control Styles (`admin/src/index.css`):**
   - *Before:* `Cormorant Garamond` was used on headings and KPI values, while `.admin-toolbar`, `.admin-search`, `.admin-select`, and `.list-table` lived inside `pages/List/List.css` rather than `index.css`. Inputs used `0.88rem–0.9rem` (`~14px`) font sizes.
   - *After:* Standardized 100% of Admin UI on `Manrope` (`400–800`), promoted shared `.admin-toolbar`, `.admin-search`, `.admin-select`, `.add-field`, `.list-table`, and `.admin-modal` utilities into `admin/src/index.css`, and enforced **`48px` height + `16px` (`1rem`) font size** on every input, search bar, date picker, `<select>`, and `<textarea>`.

3. **Responsive Data Table-to-Card System (`list-table--responsive`):**
   - *Before:* Wide tables (`Menu Items`, `UPI Payments`, `Table Reservations`, `Stay Inquiries`, `Weddings & Events`, `Contact Desk`, `Customers`, and Dashboard `Recent Orders`) forced awkward horizontal scrolling or clipped badges on mobile/tablet screens.
   - *After:* Added semantic `data-label` attributes across all **8 admin tables** (`Dashboard.jsx`, `List.jsx`, `Payments.jsx`, `Reservations.jsx`, `StayInquiries.jsx`, `Events.jsx`, `Contacts.jsx`, `Customers.jsx`). On `<= 1080px`, `thead` is visually hidden (`sr-only` for screen readers) and each `tbody tr` renders as a clean, full-width card with `data-label` key-value rows and full-width `<select>` / action controls.

4. **Broken Menu Thumbnail Assets on `/list`:**
   - *Before:* Seeded dishes referencing `/assets/food/pure-veg-dish-*.webp` returned `404` on the standalone Admin app because those static assets only existed in `frontend/public/assets/food/`.
   - *After:* Added `admin/public/assets/food/` (`pure-veg-dish-1.webp` through `pure-veg-dish-4.webp`), eliminating all broken image icons on `/list`.

5. **Viewport-Safe Scrollable Modals:**
   - *Before:* `.admin-modal` (`Edit Dish`, `Reject UPI Payment`, `Order Details`, `Customer Activity`) had no `max-height` or `overflow-y`, risking cutoff on `360×800` or `1024×768` viewports.
   - *After:* Applied `max-height: calc(100dvh - 2rem); overflow-y: auto` with stacked full-width action buttons on `<= 560px` and explicit `htmlFor`/`id` label associations on all Edit Dish fields.

---

## 2. Verification Summary

- **Unit Tests (`admin` Vitest):** `6/6` passed (`RBAC customer login block`, `Dashboard unified metrics`, `Direct UPI QR verify/reject`, `Customer directory & activity modal`, `Reservation status updates`).
- **Lint & Production Build:** `0` ESLint warnings/errors; Vite production build clean.
- **Headless Playwright 9-Viewport Audit:** All `10` Admin routes + Admin Login + Mobile Navigation Drawer passed across `360×800`, `375×812`, `390×844`, `414×896`, `430×932`, `768×1024`, `1024×768`, `1280×800`, and `1440×900` with zero overflow, zero `<16px` inputs, zero broken images, and zero runtime errors.
