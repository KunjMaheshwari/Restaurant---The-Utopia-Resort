# Design System — The Utopia Resort & Restaurant

**Direction:** Contemporary Indian Heritage Luxury  
**Shared Across:** Customer Website (`frontend/src/styles/tokens.css`) and Admin Console (`admin/src/index.css`)

## 1. Color Palette

### Brand Accents
| Token | Hex | Usage |
|---|---|---|
| `--color-sandstone` | `#C6A77B` | Dividers, secondary button borders, architectural framing |
| `--color-ivory` | `#F5F0E6` | Primary light-mode page background |
| `--color-gold` | `#D6B77A` | Subtle highlights, dark-mode primary CTA, heritage eyebrow rules |
| `--color-royal-brown` | `#49362B` | Light-mode primary CTA, secondary copy |
| `--color-charcoal` | `#211C19` | Primary headings, dark editorial chapters, footer |
| `--color-terracotta` | `#A65E43` | Warm editorial accents and links |
| `--color-pool-blue` | `#91C9D5` | Swimming pool sanctuary chapter accents |

### Semantic Surfaces & Text
Both Light (`[data-theme="light"]`) and Dark (`[data-theme="dark"]`, Rajasthani Evening Palace palette) define `--bg-page`, `--bg-surface`, `--bg-elevated`, `--text-primary`, `--text-heading`, `--text-secondary`, `--text-muted`, and high-contrast status pairs (`--status-success`, `--status-warning`, `--status-danger`, `--status-info`).

## 2. Typography

| Role | Token | Font Family | Weights |
|---|---|---|---|
| Display / Editorial Headings | `--font-display` | `'Cormorant Garamond', Georgia, 'Times New Roman', serif` | `500, 600, 700` |
| Body, Forms, Tables, Prices, Buttons | `--font-sans` / `--font-body` | `'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` | `400, 500, 600, 700, 800` |

Type scale uses responsive `clamp()` values (`--text-hero`, `--text-3xl`, `--text-2xl`, `--text-xl`, `--text-card`, `--text-base`) so headlines scale smoothly from `375px` mobile through `1920px` desktop without overflow.

## 3. Spacing, Radii & Controls

- Spacing scale: `--space-1` (`0.25rem`) to `--space-12` (`6rem`).
- Radii: `--radius-sm` (`8px`), `--radius-md` (`12px`), `--radius-lg` (`16px`), `--radius-arch` (`999px 999px 14px 14px`), `--radius-pill` (`9999px`).
- Touch targets: `--touch-target: 44px`, `--control-height: 48px`, `--control-height-lg: 52px`.
- Focus ring: `--focus-ring: 0 0 0 3px rgba(214, 183, 122, 0.38)`.

## 4. Motion & Accessibility

- Motion library: `motion/react` (no duplicate animation libraries added).
- Easing curve: `cubic-bezier(0.22, 1, 0.36, 1)` (`--ease-heritage`).
- Respects `@media (prefers-reduced-motion: reduce)` globally in `tokens.css` and wraps root app in `<MotionConfig reducedMotion="user">`.

## 5. Admin Brand Consistency

The Admin Console shares the exact Utopia color tokens, focus rings, Light/Dark theme switcher (`utopia-theme` in `localStorage`), and button/status semantics while prioritizing tabular readability with **Manrope** for dense data tables, filters, and forms.
