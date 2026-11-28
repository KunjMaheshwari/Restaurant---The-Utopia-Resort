# PERFORMANCE AUDIT — THE UTOPIA RESORT & RESTAURANT

**Measurement Method:** Vite production bundle analysis + Playwright Chromium `PerformanceNavigationTiming` & `PerformancePaintTiming` on `http://127.0.0.1:4173/` (`1440 × 900`).

---

## 1. Bundle Optimization Results

- Removed unused `@stripe/stripe-js` dependency from `frontend/package.json`.
- Configured `manualChunks` in `frontend/vite.config.js` splitting React, Motion, and UI utilities into long-term cacheable vendor chunks:

| Chunk | Before | After (Raw / Gzip) |
| --- | --- | --- |
| Main App Entry (`index-*.js`) | `437 KB` raw | **`90.52 KB` / `33.87 KB` gzip** |
| `react-vendor` | bundled in main | `163.82 KB` / `53.48 KB` gzip |
| `motion-vendor` | bundled in main | `138.48 KB` / `47.55 KB` gzip |
| `ui-vendor` | bundled in main | `58.83 KB` / `23.08 KB` gzip |
| Lazy Route Chunks (11 routes) | code-split | `1.8 KB` – `12.66 KB` each |

---

## 2. Real Browser Measurements (Homepage `1440 × 900`, Local Preview)
- **First Contentful Paint (FCP):** `44 ms`
- **DOM Interactive:** `4 ms`
- **Load Event:** `7 ms`
- **DOM Node Count:** `536`
- **Lighthouse CLI Score:** **NOT TESTED** (Lighthouse CLI not installed in sandbox; raw Chromium paint/navigation metrics measured directly instead).
