# Production Release & Deployment Status Report — THE UTOPIA RESORT & RESTAURANT

**Release Date:** 2026-11-29  
**Repository:** `https://github.com/KunjMaheshwari/Restaurant---The-Utopia-Resort`  
**Branch:** `master`  

---

## 1. Git Commits Pushed to `origin/master`

| Commit | Summary |
| :---: | :--- |
| `551181b` | `fix(deploy): resolve Render MongoDB environment configuration` |
| `5c59fa5` | `feat(ui): implement global light and dark theme system` |
| `9d82384` | `fix(ui): improve responsive theme styling across customer and admin` |
| `6ff531a` | `fix(audit): enforce UPI duplicate UTR & revenue separation, guard unset API URL, and fix profile heading & drawer visibility` |
| `a169e41` | `test: add 5-dataset audit suite, theme persistence unit tests, and 9-viewport Light/Dark Playwright tests` |

---

## 2. Automated Test & Build Summary

| Suite | Passed | Failed | Blocked | Scope |
| :--- | :---: | :---: | :---: | :--- |
| Backend Integration & Unit (`cd backend && npm test`) | **74** (10 files) | `0` | `0` | Isolated Test DB |
| Customer Frontend Unit (`cd frontend && npm test`) | **11** | `0` | `0` | Local Vitest |
| Admin Console Unit (`cd admin && npm test`) | **8** | `0` | `0` | Local Vitest |
| Full-Stack 9-Viewport Light/Dark Playwright E2E | **6** (414 checks) | `0` | `0` | Local Full-Stack Chromium |
| Live Production Playwright Audit (`after` deploy) | **All UI/Route/Theme Checks** | `0` | **API/Auth Writes** | Live Vercel Production |
| ESLint & Production Vite Builds (`frontend` + `admin`) | **PASS (0 warnings)** | `0` | `0` | Local & Vercel |

---

## 3. Live Deployment & Infrastructure Status

| Service | Live URL | Status | Details |
| :--- | :--- | :---: | :--- |
| **Customer Frontend (Vercel)** | `https://the-utopia-resort-restaurant.vercel.app/` | **DEPLOYED (`a169e41`)** | Serving `/assets/index-Dqv44qgj.js`, anti-FOUC Light/Dark theme live, all 12 routes HTTP `200`, `0` broken images, `0` overflow |
| **Admin Console (Vercel)** | `https://admin-restaurant-the-utopia-resort.vercel.app/` | **DEPLOYED (`a169e41`)** | Serving `/assets/index-CMg2W8fj.js`, anti-FOUC Light/Dark theme live, all 10 routes gated by Admin Login |
| **Backend API (Render)** | `https://restaurant-the-utopia-resort.onrender.com` (legacy) / `utopia-resort-api` (`render.yaml`) | **BLOCKED (External Env)** | Legacy server responds `200 API Working` on `/` and `404` on `/api/health`; new backend deploy requires `MONGODB_URI` in Render Dashboard |
| **Database (MongoDB Atlas)** | `utopia-resort-prototype` | **BLOCKED (External Credentials)** | No Atlas connection string is stored locally; never fabricated |

---

## 4. Exact Remaining Owner Actions to Complete Live Cloud API Wiring

1. **Render Dashboard → Backend Service → Environment:**
   - Add `MONGODB_URI` pointing to your MongoDB Atlas cluster (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/utopia-resort-prototype?retryWrites=true&w=majority`).
   - Add `RESEND_API_KEY` if real OTP email delivery is desired (keep `PROTOTYPE_MODE=true`).
   - Trigger **Manual Deploy → Deploy latest commit** and verify `GET https://<your-render-service>.onrender.com/api/health` returns `200 OK` with `database: "connected"`.
2. **Vercel Dashboard → Customer Project & Admin Project → Settings → Environment Variables:**
   - Set `VITE_API_URL=https://<your-render-service>.onrender.com` and `VITE_PROTOTYPE_MODE=true` on **both** projects, then redeploy.
3. **Admin Account:**
   - Ensure an authorized admin user exists in `utopia-resort-prototype` (`role: "admin"`, `emailVerified: true`, `isActive: true`) to sign in to `https://admin-restaurant-the-utopia-resort.vercel.app/`.
