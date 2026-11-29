# Global Typography Standardization Report (`Manrope`)

**Project:** The Utopia Resort & Restaurant (`frontend/` + `admin/`)  
**Audit Date:** 2026-11-29  
**Standardized Font Family:** `'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`

---

## 1. Typography Audit Findings (Before Standardization)

Previously, the customer website and admin console mixed multiple conflicting typefaces:
1. **`Cormorant Garamond` / `Georgia` / `serif`** on `h1–h4`, `.royal-hero__title`, `.page-hero__title`, `.section-heading__title`, `.editorial-title`, `.food-card__name`, `.royal-nav__brand-name`, `.royal-nav__drawer-links a`, `.login-popup-title h2`, `.cart-row__info h3`, `.order-card__id`, `.contact-panel-title`, `.metric-card__value`, and `.admin-navbar__title`. Because `Cormorant Garamond` has a substantially smaller x-height and looser vertical metrics than `Manrope`, card headings, modal titles, and numeric KPIs appeared visually inconsistent next to `Manrope` body copy.
2. **`ui-monospace` / `SFMono-Regular`** on `.login-otp-input` (`LoginPopup.css`) and browser-default monospace on `<code>` UTR tags.
3. **Tiny All-Caps Labels (`11px` / `0.68rem–0.74rem`)** with wide tracking (`0.1em–0.22em`) on form labels, causing poor legibility on mobile screens.
4. **Sub-16px Form Inputs (`14px` / `0.875rem–0.94rem`)** across customer and admin forms, triggering forced viewport zoom on iOS Safari.

---

## 2. Standardization Changes Implemented

1. **Google Fonts Loading (`frontend/index.html` & `admin/index.html`)**:
   - Removed `Cormorant Garamond` completely (saving an extra font family network payload).
   - Loaded **`Manrope` weights `400, 500, 600, 700, 800`** with `display=swap` and `preconnect` hints.
2. **Global Token & Selector Enforcement (`frontend/src/styles/tokens.css`, `frontend/src/index.css`, `admin/src/index.css`)**:
   - Defined `--font-sans: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;` and aliased both `--font-display` and `--font-body` to `var(--font-sans)`.
   - Explicitly bound `html`, `body`, `h1–h6`, `button`, `input`, `select`, `textarea`, `optgroup`, `code` (with `font-variant-numeric: tabular-nums`), and `.Toastify__toast` notifications to `var(--font-sans)`.
   - Verified via source scan (`grep -rn -i -E "Cormorant|Georgia|Times New Roman|ui-monospace"`) and Playwright `getComputedStyle()` across 207 route-by-viewport checks that **zero legacy font families remain**.

---

## 3. Responsive Fluid Typography Scale

| Element Role | Token / Selector | Mobile (`360–430px`) | Desktop (`1280–1440px`) | Weight | Line Height | Letter Spacing |
|---|---|---|---|---|---|---|
| **Hero Heading (`h1`)** | `--text-hero` (`.royal-hero__title`) | `32.8px` (`2.05rem`) | `58.4px` (`3.65rem`) | `800` | `1.12` | `-0.025em` |
| **Main Page Heading (`h1`)** | `--text-3xl` (`.page-hero__title`, page headers) | `28px` (`1.75rem`) | `44px` (`2.75rem`) | `800` | `1.14–1.18` | `-0.022em` |
| **Section Heading (`h2`)** | `--text-2xl` (`.section-heading__title`, `.editorial-title`) | `22px` (`1.375rem`) | `34px` (`2.125rem`) | `700` | `1.18–1.2` | `-0.02em` |
| **Modal / Panel Heading** | `--text-xl` | `18px` (`1.125rem`) | `22px` (`1.375rem`) | `700` | `1.25` | `-0.015em` |
| **Card Heading (`h3`)** | `--text-card` (`.food-card__name`, room & order cards) | `17px` (`1.0625rem`) | `21px` (`1.3125rem`) | `700` | `1.28–1.3` | `-0.01em` |
| **Lead / Subheading** | `--text-lg` | `16px` (`1rem`) | `18.4px` (`1.15rem`) | `400` | `1.68–1.7` | `0` |
| **Body Copy** | `--text-base` | `15px` (`0.9375rem`) | `16px` (`1rem`) | `400` | `1.65–1.72` | `0` |
| **Form Labels** | `--text-label` | `14px` (`0.875rem`) | `14px` (`0.875rem`) | `600` | `1.35` | `-0.005em` |
| **Form Inputs / Selects / Textareas** | `--text-input` | **`16px` (`1rem`)** | **`16px` (`1rem`)** | `500` | `1.4` | `0` |
| **Buttons** | `--text-btn` / `.h-btn` / `.admin-btn` | `14px–15px` | `14px–16px` | `600–700` | `1.3` | `0.01em` |
| **Supporting / Captions** | `--text-xs` | `13px` (`0.8125rem`) | `13px` (`0.8125rem`) | `500–600` | `1.45–1.55` | `0` |
| **Numeric Prices, Totals, KPIs, OTP & UTR** | `tabular-nums` | Aligned digits | Aligned digits | `700–800` | `1.2–1.4` | `0` (`0.25em` OTP) |
