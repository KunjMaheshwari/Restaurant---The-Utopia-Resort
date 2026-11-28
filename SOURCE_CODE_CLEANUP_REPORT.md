# Source Code Cleanup Report

**Date**: 2026-11-29  
**Methodology**: Full static `git grep` reference & import analysis across `frontend/`, `admin/`, `backend/`, build configs, routes, tests, and deployment manifests prior to removal. User-created untracked file `frontend/public/assets/QR_Code.jpeg` was preserved untouched.

---

## 1. Tracked Files Removed from Git (61 Total)

| Path / Group | Count | Reason for Removal | Evidence of Zero Active Usage |
| --- | --- | --- | --- |
| `backend/.env` | 1 | Security defect: tracked `.env` from initial commit `614568a` containing weak 13-char JWT secret & legacy test key | Replaced by `backend/.env.example` + `.gitignore` rules |
| `frontend/src/components/AppDownload/{AppDownload.jsx,AppDownload.css}` | 2 | Unused legacy Tomato mobile-app download banner | `0` imports across `frontend/src/` |
| `frontend/src/components/ResortStory/{ResortStory.jsx,ResortStory.css}` | 2 | Superseded prototype component replaced by editorial chapters in `Home.jsx` | `0` imports across `frontend/src/` |
| `frontend/src/components/RoomsShowcase/{RoomsShowcase.jsx,RoomsShowcase.css}` | 2 | Superseded component replaced by `Home.jsx` & `StayPage.jsx` spreads | `0` imports across `frontend/src/` |
| `frontend/src/assets/food_1.png` … `food_32.png` | 32 | Unused legacy non-Utopia template food PNGs | `0` imports in `frontend/src/assets/assets.js` or any component |
| `frontend/src/assets/{app_store,play_store,facebook_icon,linkedin_icon,twitter_icon,rating_starts,header_img}.png` | 7 | Unused legacy template icons | `0` references after removing `AppDownload.jsx` |
| `frontend/public/header_img.png` | 1 | Unused legacy public header PNG | `0` references across `frontend/` |
| `backend/uploads/172629*.png` | 20 | Legacy Sept-2024 Tomato template sample uploads (~10 MB binary bloat); replaced with `backend/uploads/.gitkeep` | `0` DB seed or source references (seeds use `/assets/food/*`) |

*(Note: Empty untracked root `uploads/` directory was also removed.)*

---

## 2. Post-Cleanup Verification

All linters, unit/integration suites, production builds, and Playwright E2E tests were executed **after** file removal:
- `cd frontend && npm run lint` → **0 errors, 0 warnings**
- `cd admin && npm run lint` → **0 errors, 0 warnings**
- `cd backend && npm test` → **63/63 passed**
- `cd frontend && npm test` → **8/8 passed**
- `cd admin && npm test` → **6/6 passed**
- `cd frontend && npm run build` → **Succeeded (`925ms`)**
- `cd admin && npm run build` → **Succeeded (`654ms`)**
- `cd frontend && npx playwright test --headed` → **Passed across all 5 viewports**
