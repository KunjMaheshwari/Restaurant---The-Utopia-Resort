# Form & Input Field Engineering Audit

**Project:** The Utopia Resort & Restaurant (`frontend/` + `admin/`)  
**Audit Date:** 2026-11-29

---

## 1. Root Causes of Previous Input & Form Usability Issues

1. **Fragmented, Conflicting Form Stylesheets:** Input styles were re-declared independently across `forms.css`, `BookingInquiryForm.css`, `StayBookingBar.css`, `WeddingEvents.css`, `LoginPopup.css`, `PlaceOrder.css`, `UpiQrPanel.css`, `MyOrders.jsx` (inline styles), `Add.css`, `List.css`, and `AdminLogin.css` with mismatched heights (`36px–46px`), borders, backgrounds, and paddings.
2. **Sub-16px Input Font Sizes (`14px`–`15px`):** Nearly every `<input>`, `<select>`, and `<textarea>` used `var(--text-sm)` (`14px`) or `0.88rem–0.94rem`, causing iOS Safari to auto-zoom the viewport on focus and making typed characters look cramped.
3. **CSS Specificity Cascade Bug on Dark Booking Bar:** `StayBookingBar.css` used `.stay-booking-field label` (`(0,1,1)`), which lost in production Vite CSS bundling order to `forms.css`, rendering dark brown labels on a dark charcoal background.
4. **Native `<select>` and `<input type="date">` Clipping & Blowout:** Missing `appearance: none`, custom chevron spacing (`padding-right: 2.5rem`), and `min-width: 0` caused native date pickers and dropdowns to clip descenders or push grid columns wider than `360px` screens.
5. **Tiny Uppercase Labels (`11px`):** All-caps `0.7rem` labels with `0.1em` tracking reduced readability and wrapped awkwardly on narrow mobile fields.

---

## 2. Unified Form System Architecture

All customer forms now inherit from a single authoritative stylesheet (`frontend/src/styles/forms.css`), and all admin forms/toolbars inherit from `admin/src/index.css`:

- **Box Model & Width Safety:** `box-sizing: border-box; width: 100%; max-width: 100%; min-width: 0;` on every field wrapper and control.
- **Control Dimensions:**
  - Single-line `<input>` & `<select>`: `height: 48px; min-height: 48px; padding: 0.68rem 0.95rem;` (`padding-right: 2.5rem` on `<select>` with crisp SVG chevron).
  - `<textarea>`: `min-height: 120px` (customer) / `116px` (admin), `padding: 0.78rem 0.95rem; line-height: 1.55; resize: vertical`.
- **Typography:**
  - Input / Select / Textarea value text: **`16px` (`1rem`) `Manrope` (`500` weight)** on all viewports.
  - Labels: **`14px` (`0.875rem`) `Manrope` (`600` weight)** in clean sentence/title case.
  - Placeholder text: `#857366` (`400` weight, WCAG-compliant readability against `#ffffff` surface).
- **Interactive & Validation States:**
  - `:hover`: border deepens to `--color-royal-brown` (`#49362B`) or `--color-gold` on dark surfaces.
  - `:focus`: `outline: none; border-color: var(--color-royal-brown); box-shadow: 0 0 0 3px rgba(214, 183, 122, 0.38);`.
  - `:disabled`: muted ivory surface (`#ECE3D3`) with `cursor: not-allowed`.
  - `.field-error`: `13px` (`0.8125rem`) `#9B362C` (`600` weight) directly beneath the invalid control without layout collision.

---

## 3. Complete Inventory of Audited & Verified Forms (16 Forms)

| # | Application | Route / Component | Controls Verified | Mobile Stacking (`<= 640px`) |
|---|---|---|---|---|
| 1 | Customer | `LoginPopup.jsx` (Password Login & Sign Up) | Name, Email, Password (`40×40px` show/hide toggle), Terms checkbox | Single-column modal (`max-height: calc(100dvh - 2rem)`) |
| 2 | Customer | `LoginPopup.jsx` (Email OTP Flow) | OTP Email, 6-digit `tabular-nums` OTP input (`1.25rem`, `0.25em` spacing) | Single-column modal, zero digit clipping at `360px` |
| 3 | Customer | `StayBookingBar.jsx` (`/` & `/stay`) | Check-In date, Check-Out date, Adults select, Children select | `5-col` → `2-col` (`<= 1024px`) → `1-col` (`<= 640px`), gold labels on `#181411` fields |
| 4 | Customer | `StayPage.jsx` (`#stay-inquiry`) | Guest Name, Phone, Email, Room Category select, Check-In, Check-Out, Special Requests | `3-col` → `2-col` (`<= 900px`) → `1-col` (`<= 640px`), full-width submit |
| 5 | Customer | `FoodDisplay.jsx` (`/dining` toolbar) | Dish search input (`48px` pill + `36×36px` clear button), Sort `<select>` | Full-width search + full-width sort row |
| 6 | Customer | `BookingInquiryForm.jsx` (`/dining#reservations`) | Name, Phone, Email, Preferred Date, Time Slot select, Guests number, Special Requests | `3-col` → `2-col` (`<= 900px`) → `1-col` (`<= 640px`), full-width submit |
| 7 | Customer | `WeddingEvents.jsx` (`/` & `/weddings`) | Name, Phone, Email, Event Date, Event Type select, Guest Count, Event Details | `2-col` → `1-col` (`<= 640px`), full-width submit |
| 8 | Customer | `ContactPage.jsx` (`/contact`) | Full Name, Email, Phone, Message textarea (+ hidden off-screen honeypot) | `2-col` → `1-col` (`<= 640px`), full-width `52px` submit |
| 9 | Customer | `PlaceOrder.jsx` (`/order` Checkout) | First/Last Name, Email, Phone, Street/Room, City, State, PIN, Country, Payment radio cards | `2-col` → `1-col` (`<= 640px`), full-width order button |
| 10 | Customer | `UpiQrPanel.jsx` (`/order` UPI QR) | 12–22 char uppercase alphanumeric UTR input (`16px` `tabular-nums`) | Full-width input inside responsive QR card |
| 11 | Customer | `MyOrders.jsx` (`/myorders` UTR Resubmit) | Corrected UTR input (`48px`, `16px` font) + Submit UTR button | Stacks full-width at `<= 600px` |
| 12 | Admin | `AdminLogin.jsx` | Administrator Email, Password, `48px` Sign In button | Centered single-column card |
| 13 | Admin | `Dashboard.jsx` (Date Range Toolbar) | Start Date input, End Date input, Clear/Refresh buttons | Full-width stacked controls at `<= 640px` |
| 14 | Admin | `Add.jsx` (`/add` Dish Form) | Image upload dropzone, Dish Name, Category select, Price (`₹`), Description, checkboxes | `3-col` → `2-col` (`<= 820px`) → `1-col` (`<= 600px`) |
| 15 | Admin | `List.jsx` (`Edit Dish` Modal) | Name, Category, Price, Description, File input, checkboxes (`htmlFor`/`id` linked) | Scrollable `100dvh` modal with stacked mobile buttons |
| 16 | Admin | `Orders`, `Payments`, `Reservations`, `StayInquiries`, `Events`, `Contacts`, `Customers` | Search bars (`48px`, `16px`), status/category/date filters, row status `<select>` controls, UPI Reject modal | Full-width stacked controls on mobile & tablet (`<= 1080px`) |
