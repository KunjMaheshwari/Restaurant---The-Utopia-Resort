# PROJECT AUDIT — The Utopia Resort & Restaurant

**Audit Date:** November 2026  
**Repository:** `Restaurant---The-Utopia-Resort`  
**Scope:** Complete inspection of `frontend/`, `admin/`, `backend/`, dependencies, assets, security posture, and operational readiness prior to modernization.

---

## 1. Existing Architecture

The repository is a three-tier JavaScript/MERN monorepo without a root workspace manager:

| Layer | Directory | Tech Stack | Entry Point |
| --- | --- | --- | --- |
| Customer Web App | `frontend/` | React 18.2, Vite 5.0, React Router 6, Axios, React Toastify | `frontend/src/main.jsx` |
| Admin Panel | `admin/` | React 18.2, Vite 5.1, React Router 6, Axios, React Toastify | `admin/src/main.jsx` |
| REST API Backend | `backend/` | Node.js (ESM), Express 4.18, Mongoose 8.1, Multer 1.4, Stripe 14.17, JWT, Bcrypt | `backend/server.js` |

### Existing API Surface
- **User (`/api/user`)**: `POST /register`, `POST /login`
- **Food (`/api/food`)**: `GET /list`, `POST /add` (multipart), `POST /remove`
- **Cart (`/api/cart`)**: `POST /get`, `POST /add`, `POST /remove` (all behind `authMiddleware`)
- **Order (`/api/order`)**: `GET /list`, `POST /userorders` (auth), `POST /place` (auth), `POST /placecod` (auth), `POST /status`, `POST /verify`
- **Static Assets**: `GET /images/*` serving `backend/uploads/`

---

## 2. Existing Functionality

### Customer App (`frontend/`)
- **Homepage (`/`)**: Generic food-delivery template header (`header_img.png`), category strip (`ExploreMenu`), menu grid (`FoodDisplay` / `FoodItem`), placeholder app download banner (`AppDownload` with invalid `<h10>` tag), and footer with verified Utopia Resort contact & social links.
- **Cart (`/cart`)**: Basic table of added items, subtotal + ₹50 delivery fee, non-functional promo code input, checkout button.
- **Checkout (`/order`)**: Delivery address form, COD or Stripe payment toggle, submits client-calculated `amount` and `items`.
- **Order History (`/myorders`)**: Fetches authenticated user orders and shows basic list with a "Track Order" refresh button.
- **Payment Verification (`/verify`)**: Reads `success`, `orderId`, `session_id` query parameters and calls `/api/order/verify`.
- **Authentication**: Modal (`LoginPopup`) supporting Sign Up and Login, storing JWT in `localStorage`.

### Admin Panel (`admin/`)
- **Add Food (`/add`)**: Multipart form uploading image + name, description, price, category.
- **List Food (`/list`)**: Displays all foods with a one-click delete (`x`) without confirmation.
- **Orders (`/orders`)**: Lists all orders and allows changing status (`Food Processing`, `Out for delivery`, `Delivered`).
- **Missing**: No root `/` route (blank page on `/`), no login/authentication, no dashboard metrics, no edit food functionality, no order search/filter/pagination.

### Backend (`backend/`)
- Express server with MongoDB connection (`config/db.js`), JWT auth middleware (`middleware/auth.js`), Multer local disk uploads (`uploads/`), and Stripe checkout session creation.

---

## 3. Identified Bugs & Functional Defects

1. **Order Timestamp Bug (`backend/models/orderModel.js:9`)**: `date: { type: Date, default: Date.now() }` evaluates `Date.now()` once when the server boots instead of per document. Every order receives the server startup timestamp.
2. **Invalid HTML & Broken Semantics (`frontend/src/components/AppDownload/AppDownload.jsx:9`, `ExploreMenu.jsx:11`, `Footer.jsx:33`)**: Uses non-existent `<h10>` element, nests `<h4>` inside `<h1>`, and nests `<li>` inside `<a>`.
3. **Non-Functional UI Controls**:
   - Navbar search icon (`Navbar.jsx:29`) has no `onClick` handler or search functionality.
   - Header "View Menu" button (`Header.jsx:10`) has no `onClick` or anchor link.
   - Cart promo code form (`Cart.jsx:51-54`) does nothing on submit.
   - Footer company links (`Home`, `About us`, `Delivery`, `Privacy policy`) are plain `<li>` elements with no navigation.
   - Admin root path `/` renders nothing (no index route or redirect).
4. **Inconsistent COD Payment Status (`backend/controllers/orderController.js:97`)**: `placeOrderCod` sets `payment: true` immediately upon ordering even though Cash on Delivery has not been collected yet.
5. **Unauthenticated Cart Persistence Lost on Refresh**: Guest `cartItems` are only stored in React state, losing all selections on page reload.
6. **Cart Synchronization on Login**: Logging in overwrites any guest cart items instead of merging them with the server cart.
7. **Missing `required` on Email Input (`LoginPopup.jsx:55`)** and missing `try/catch` error handling in `onLogin`.
8. **Missing Image Memory Cleanup (`admin/src/pages/Add/Add.jsx:71`)**: `URL.createObjectURL(image)` is called on every render without `URL.revokeObjectURL`.
9. **Generic Template Branding & Assets**: Customer app still displays a generic salmon-on-orange hero banner (`header_img.png`), `rating_starts.png` static 4.5-star fake ratings on every dish, and generic "Food provides essential nutrients..." descriptions in `assets.js`.

---

## 4. Critical Security Vulnerabilities

1. **CRITICAL — Hardcoded MongoDB Credentials (`backend/config/db.js:5`)**: Fallback URI contains plaintext database username and password (`mongodb+srv://kunjm:test123@...`). Additionally, `backend/.env` is tracked in the repository.
2. **CRITICAL — Unprotected Admin Endpoints**:
   - `POST /api/food/add` — anyone on the internet can upload arbitrary files and add menu items.
   - `POST /api/food/remove` — anyone can delete menu items.
   - `GET /api/order/list` — exposes all customer PII (names, emails, phones, addresses, orders) publicly without authentication.
   - `POST /api/order/status` — anyone can alter any order's status.
3. **CRITICAL — Client-Side Price & Amount Manipulation (`orderController.js:28, 39, 95`)**: Both `placeOrder` and `placeOrderCod` trust `req.body.amount` and `item.price` sent from the browser instead of looking up authoritative prices from MongoDB `foodModel`.
4. **CRITICAL — Insecure Payment Verification & Arbitrary Order Deletion (`orderController.js:143-180`)**:
   - `POST /api/order/verify` is unauthenticated.
   - Sending `{ orderId, success: "true" }` WITHOUT `session_id` bypasses Stripe verification and marks any order paid.
   - Sending `{ orderId, success: "false" }` deletes any order in the database.
   - No signed Stripe webhook handler exists.
5. **HIGH — Unrestricted File Uploads (`backend/routes/foodRoute.js:8-15`)**: Multer accepts any file type (including `.html`, `.js`, `.svg` with XSS), has no size limit, and concatenates raw `file.originalname`.
6. **HIGH — Missing JWT Expiration & Role Claims (`backend/controllers/userController.js:7-9`)**: Tokens never expire (`jwt.sign({ id }, secret)`) and carry no `role` claim for RBAC.
7. **HIGH — Open CORS & Missing Security Headers (`backend/server.js:17`)**: `app.use(cors())` allows all origins; no `helmet`, no rate limiting (`express-rate-limit`), no input sanitization, no centralized error handler, and no MongoDB `ObjectId` validation.
8. **MEDIUM — Sensitive Error Leakage (`backend/middleware/auth.js:13`)**: Raw JWT error messages are returned directly to clients with HTTP 200 status codes.

---

## 5. Performance & Accessibility Issues

- **Performance**:
  - No route-based code splitting (`React.lazy` / `Suspense`).
  - No `loading="lazy"` on food/gallery images.
  - No database indexes on `orderModel` (`userId`, `date`, `status`) or `foodModel` (`category`, `name`).
  - No pagination on `/api/order/list` or `/api/food/list`.
  - Duplicate `header_img.png` in both `frontend/public/` and `frontend/src/assets/`.
  - `body-parser` is installed in `backend/package.json` but unused (`express.json()` is used).
- **Accessibility**:
  - Almost all `<img>` tags have empty `alt=""` attributes.
  - Interactive elements (`<p>` for remove item, `<div>` for category/payment selection, `<img>` for add/remove cart) are not semantic `<button>` elements and lack keyboard accessibility (`tabIndex`, `onKeyDown`, `aria-label`).
  - No skip-to-content link, no focus-visible outlines, no `prefers-reduced-motion` support.
- **SEO**:
  - Minimal `index.html` with no meta description, Open Graph, Twitter cards, canonical URL, `robots.txt`, `sitemap.xml`, or JSON-LD `Restaurant` structured data.
- **Testing**:
  - Zero unit tests, zero API integration tests, zero E2E tests across `frontend/`, `admin/`, and `backend/`.

---

## 6. Recommended Improvements & Implementation Priorities

| Priority | Phase | Scope |
| --- | --- | --- |
| P0 | Phase 2 | Build Rajasthani Heritage Design System (tokens, typography, reusable components, bespoke property imagery). |
| P0 | Phase 7 | Harden backend security: remove hardcoded credentials, add RBAC admin auth, server-side order pricing, Stripe webhook verification, secure Multer uploads, Helmet, CORS allowlist, rate limiting, validation, reservation inquiries API, health endpoint. |
| P1 | Phases 3–5 | Redesign full customer website: cinematic hero, editorial resort story, The Second Wife dining experience, gallery lightbox, smart menu search/sort/filter, persistent merged cart, quick reorder, reservation inquiry form, verified contact & Agoda external stay link. |
| P1 | Phase 6 | Redesign Admin Dashboard with secure login, real operational analytics, full CRUD food management (add/edit/delete/availability), and searchable/filterable/paginated order & reservation management. |
| P2 | Phases 8–9 | Code splitting, lazy loading, DB indexes, `prefers-reduced-motion`, full SEO metadata, `robots.txt`, `sitemap.xml`, JSON-LD. |
| P2 | Phases 10–12 | Comprehensive Vitest + Supertest + MongoDB Memory Server backend tests, Vitest + RTL frontend/admin tests, Playwright E2E + responsive matrix tests, CI workflow, and complete production documentation. |
