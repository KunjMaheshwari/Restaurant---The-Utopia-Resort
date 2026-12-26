# The Utopia Resort & Restaurant — Unified Light & Dark Theme Design System

> **Status:** Standardized & verified (Customer Website + Admin Console)  
> **Brand Identity:** Contemporary Indian Heritage Luxury (Sandstone, Ivory, Antique Gold, Royal Brown, Charcoal, Terracotta)  
> **Typography Pairing:** `Cormorant Garamond` (Editorial Display) + `Manrope` (UI, Body, Forms, Tables)  
> **Prototype Safety:** `PROTOTYPE_MODE=true` remains active; no payment or booking logic altered.

---

## 1. Design Token Architecture

Theme tokens are centralized in two single-source-of-truth stylesheets:

- **Customer Website:** [`frontend/src/styles/tokens.css`](../frontend/src/styles/tokens.css)
- **Admin Console:** [`admin/src/index.css`](../admin/src/index.css)

Both applications switch themes by setting `data-theme="light"` or `data-theme="dark"` on `document.documentElement` (`:root`), paired with native `color-scheme` and `<meta name="theme-color">` updates so scrollbars, form controls, date pickers, and mobile browser chrome stay cohesive.

---

## 2. Core Brand Palette (Shared Across Both Modes)

| Token | Value | Usage |
|---|---|---|
| `--color-sandstone` | `#C6A77B` | Secondary borders, architectural accents |
| `--color-ivory` | `#F5F0E6` | Light-mode canvas, light text on dark/hero surfaces |
| `--color-gold` | `#D6B77A` | Champagne-gold heritage accent, dark-mode primary action |
| `--color-royal-brown` | `#49362B` | Light-mode primary action, secondary editorial ink |
| `--color-charcoal` | `#211C19` | Primary light-mode ink, dark surfaces, dark-only heroes |
| `--color-terracotta` | `#A65E43` | Warm hospitality accent, cart badge |
| `--color-pool-blue` | `#91C9D5` | Subtle atmospheric tint for pool/info states |

---

## 3. Semantic Theme Tokens — Light vs. Dark

### Surfaces & Backgrounds

| Token | Light Mode (`:root[data-theme='light']`) | Dark Mode (`:root[data-theme='dark']`) |
|---|---|---|
| `--bg-page` | `#F5F0E6` | `#171513` |
| `--bg-secondary` | `#FFFFFF` | `#211C19` |
| `--bg-surface` | `#FFFFFF` | `#29231F` |
| `--bg-surface-elevated` / `--bg-elevated` | `#FBF8F2` | `#332B25` |
| `--bg-surface-alt` (Customer) | `#EFE7D8` | `#211C19` |
| `--bg-input` | `#FFFFFF` | `#29231F` |
| `--bg-input-focus` | `#FFFEFB` | `#332B25` |
| `--bg-input-disabled` (Customer) | `#ECE3D3` | `#1E1A17` |
| `--bg-chip` | `#F5F0E6` | `#332B25` |
| `--bg-dark` (Customer) | `#211C19` | `#14110F` |
| `--bg-dark-elevated` (Customer) | `#2B2420` | `#211C19` |
| `--bg-table-head` (Admin) | `rgba(198, 167, 123, 0.1)` | `rgba(214, 183, 122, 0.08)` |

### Typography & Ink

| Token | Light Mode | Dark Mode |
|---|---|---|
| `--text-primary` / `--text-heading` | `#211C19` | `#F5F0E6` |
| `--text-secondary` | `#49362B` | `#D0C3B3` |
| `--text-muted` | `#69564A` | `#B6A796` |
| `--text-placeholder` | `#857366` | `#8D7E6F` |
| `--text-accent` | `#A65E43` | `#E2A889` |
| `--text-on-dark` (Customer) | `#F5F0E6` | `#F5F0E6` |
| `--text-on-dark-muted` (Customer) | `#DED3C1` | `#D5C8B6` |

### Interactive Buttons (Standardized Semantic Tokens)

| Token | Light Mode | Dark Mode |
|---|---|---|
| `--btn-primary-bg` | `#49362B` | `#D6B77A` |
| `--btn-primary-text` | `#F5F0E6` | `#171513` |
| `--btn-primary-hover-bg` | `#211C19` | `#E3C891` |
| `--btn-secondary-text` | `#49362B` | `#F5F0E6` |
| `--btn-secondary-border` | `#C6A77B` (Customer) / `rgba(198,167,123,0.62)` (Admin) | `#5E5043` |
| `--btn-danger-bg` *(added)* | `#9B362C` | `#B44236` |
| `--btn-danger-text` *(added)* | `#FFFFFF` | `#F5F0E6` |
| `--btn-danger-hover-bg` *(added)* | `#7D2921` | `#9B362C` |

### Borders, Elevation & Status

| Token | Light Mode | Dark Mode |
|---|---|---|
| `--border-subtle` | `#E4D8C5` | `#3A322B` |
| `--border-sandstone` | `rgba(198,167,123,0.62)` / `0.56` | `#493F35` |
| `--border-control` | `#CBB697` | `#5B4E42` |
| `--border-focus` | `#49362B` | `#D6B77A` |
| `--status-success` / `-bg` | `#266343` / `#E5F3EB` | `#6FD09C` / `rgba(47,111,78,0.28)` |
| `--status-warning` / `-bg` | `#8E5C18` / `#FBF0DC` | `#F0BE6D` / `rgba(181,130,48,0.24)` |
| `--status-danger` / `-bg` | `#9B362C` / `#FCEBE9` | `#F4938A` / `rgba(155,54,44,0.28)` |
| `--status-info` / `-bg` | `#3A7683` / `rgba(145,201,213,0.25)` | `#8CD0DD` / `rgba(78,139,152,0.26)` |
| `--shadow-sm` | `0 2px 10px rgba(33,28,25,0.05)` | `0 4px 14px rgba(0,0,0,0.32)` |
| `--shadow-md` | `0 10px 28px rgba(33,28,25,0.09)` | `0 12px 32px rgba(0,0,0,0.45)` |
| `--shadow-lg` | `0 20px 48px rgba(33,28,25,0.16)` | `0 24px 56px rgba(0,0,0,0.62)` |
| `--focus-ring` | `0 0 0 3px rgba(214,183,122,0.38)` | `0 0 0 3px rgba(214,183,122,0.32)` |

---

## 4. Typography & Motion

- **Display Font (`--font-display`):** `'Cormorant Garamond', Georgia, 'Times New Roman', serif` (weights `500`, `600`, `700`).
- **UI & Body Font (`--font-sans` / `--font-body`):** `'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (weights `400–800`).
- **Reduced Motion:** `tokens.css` includes `@media (prefers-reduced-motion: reduce)` clamping animation and transition durations globally.
- **Custom Select Chevron:** `--select-chevron` switches stroke color automatically (`#49362B` light / `#F5F0E6` dark).
- **Loading Shimmer:** `--shimmer-gradient` switches between ivory tones (light) and charcoal/espresso tones (dark).

---

## 5. Theme Persistence & Anti-FOUC Protocol

Both [`frontend/src/Context/ThemeContext.jsx`](../frontend/src/Context/ThemeContext.jsx) and [`admin/src/context/ThemeContext.jsx`](../admin/src/context/ThemeContext.jsx) share the exact same persistence architecture:

1. **Storage Key:** `utopia-theme` in `localStorage`.
2. **Initial Resolution:** `getStoredTheme() || getSystemTheme()` (`prefers-color-scheme: dark`).
3. **Inline Anti-FOUC Script:** Both [`frontend/index.html`](../frontend/index.html) and [`admin/index.html`](../admin/index.html) execute a synchronous inline script in `<head>` before React mounts, setting `data-theme` and `colorScheme` immediately to eliminate flashes of wrong theme on reload.
4. **System Change Respect:** `matchMedia('(prefers-color-scheme: dark)')` listener updates the theme *only* when no explicit user preference exists in `localStorage` (`getStoredTheme() === null`).
5. **Cross-Tab Synchronization:** `window.addEventListener('storage', ...)` keeps open tabs aligned when the user toggles the theme in another tab.
6. **Browser Chrome Meta:** Updates `<meta name="theme-color">` to `#171513` (dark) or `#F5F0E6` (light).
7. **Graceful Degradation:** All `localStorage` reads/writes are wrapped in `try/catch` for restricted storage or private browsing contexts.

---

## 6. Intentional Hardcoded Color Exceptions

| Location | Value | Justification |
|---|---|---|
| [`frontend/src/components/ui/UpiQrPanel.css`](../frontend/src/components/ui/UpiQrPanel.css) line 74 | `background: #ffffff;` | Required to guarantee reliable optical QR code scanning contrast in dark mode. |
| `PageHero.css`, `Header.css`, `Footer.css`, `AdminLogin.css` | Dark charcoal/espresso backdrop gradients | Intentionally dark-only editorial hero, footer, and login-backdrop surfaces across both modes for heritage contrast. |
