# Final Application Audit & Complete Feature Inventory

**Project**: The Utopia Resort & Restaurant (`KunjMaheshwari/Restaurant---The-Utopia-Resort`, branch `master`)  
**Audit Date**: 2026-11-29  
**Operating Mode**: Prototype Mode (`PROTOTYPE_MODE=true` / `VITE_PROTOTYPE_MODE=true` by default)

---

## 1. Architecture Overview

| Layer | Stack | Directory | Target Hosting |
| --- | --- | --- | --- |
| Customer Website | React 18, Vite 5, React Router 6, Motion, Axios | `frontend/` | Vercel (`the-utopia-resort-restaurant.vercel.app`) |
| Admin Console | React 18, Vite 5, React Router 6, Axios | `admin/` | Separate Vercel Project |
| REST API Backend | Node.js (ESM), Express 4, Mongoose 8, Multer, Resend | `backend/` | Render (`render.yaml`, Free Tier Blueprint) |
| Database | MongoDB (`utopia_resort_e2e_test` in isolated tests) | Atlas / MemoryServer | MongoDB Atlas (M0 Free Tier for Prototype) |

---

## 2. Complete Customer-Facing Route & Feature Inventory

| Feature / Route | Purpose | Frontend Component(s) | Backend API(s) | MongoDB Model(s) | Auth Required | Admin Required | Verification Method |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` (Homepage) | Editorial hero, 3D tilt facade, 5 rooms preview, pure-veg highlights, wedding preview, prototype banner | `Home.jsx`, `Header.jsx`, `StayBookingBar.jsx`, `PrototypeBanner.jsx` | `GET /api/food/list` | `food` | No | No | Unit (`app.test.jsx`) + Playwright 5 viewports |
| `/stay` | 5 room categories, sample tariffs, amenities, Demo Stay Inquiry form | `StayPage.jsx`, `StayBookingBar.jsx` | `GET /api/accommodation/rooms`, `POST /api/accommodation/inquiries` | `stayInquiry` | Optional (links `userId` if signed in) | No | Unit + Backend (`hospitality-and-admin.test.js`, `five-records-and-audit.test.js`) + Playwright E2E |
| `/dining` | Pure-veg menu catalog, category pills, search filter, availability guard, Table Reservation form | `DiningPage.jsx`, `ExploreMenu.jsx`, `FoodDisplay.jsx`, `FoodItem.jsx`, `BookingInquiryForm.jsx` | `GET /api/food/list`, `POST /api/reservations` | `food`, `reservation` | Optional | No | Unit + Backend + Playwright E2E |
| `/experiences` | Swimming pool, gardens, Sanchi heritage proximity, Utopia Salon preview | `ExperiencesPage.jsx` | Static / `RESORT_INFO` | — | No | No | Unit + Playwright 5 viewports |
| `/weddings` | Mahal wedding & conference showcase + Event Consultation inquiry form | `WeddingsPage.jsx`, `WeddingEvents.jsx` | `POST /api/events/inquiries` | `eventInquiry` | Optional | No | Unit + Backend + Playwright E2E |
| `/gallery` | Category-filtered photo gallery + keyboard/touch lightbox (`ArrowLeft`, `ArrowRight`, `Escape`) | `GalleryPage.jsx`, `ImageGallery.jsx` | `GET /api/gallery` + local `/assets/*` | `gallery` | No | No | Unit + Backend + Playwright E2E |
| `/contact` | Sample concierge details + Contact form with hidden `website` honeypot & duplicate cooldown | `ContactPage.jsx` | `POST /api/contact` | `contact` | Optional | No | Unit + Backend (`five-records-and-audit.test.js`) + Playwright E2E |
| Auth Modal (Password & Email OTP) | Password login/register + Resend 6-digit Email OTP sign-in with 60s resend cooldown | `LoginPopup.jsx`, `StoreContext.jsx` | `POST /api/user/login`, `/register`, `/request-otp`, `/verify-otp`, `/refresh`, `/logout` | `user`, `otpChallenge`, `revokedToken` | No | No | Unit + Backend (`auth.test.js`, `otp.test.js`) + Playwright E2E |
| `/cart` | Guest `localStorage` & server-synced cart, steppers (max 50), clear confirmation, server total preview | `Cart.jsx`, `ConfirmDialog.jsx`, `StoreContext.jsx` | `POST /api/cart/add`, `/remove`, `/clear`, `/get`, `/validate` | `user`, `food` | Checkout requires auth | No | Unit + Backend (`api.test.js`) + Playwright E2E |
| `/order` | Delivery validation + Cash on Delivery (`COD`) & Direct UPI QR (`UPI_QR`) + UTR submission | `PlaceOrder.jsx`, `UpiQrPanel.jsx` | `POST /api/order/placecod`, `POST /api/order/placeupi` | `order`, `food`, `user` | Yes (Customer JWT) | No | Unit + Backend (`upi.test.js`) + Playwright E2E |
| `/myorders` | Customer order history, status badges, cancel eligible order, quick reorder, resubmit rejected UTR | `MyOrders.jsx` | `POST /api/order/userorders`, `POST /api/order/:id/cancel`, `POST /api/order/:id/upi-payment` | `order` | Yes (Customer JWT) | No | Backend (`upi.test.js`, `api.test.js`) + Playwright E2E |
| `/profile` | Verified profile details, recent orders & UPI statuses, reservations (with cancel), stay inquiries | `ProfilePage.jsx` | `GET /api/user/profile`, `/history`, `PATCH /api/reservations/:id/cancel` | `user`, `order`, `reservation`, `stayInquiry`, `eventInquiry` | Yes (Customer JWT) | No | Backend (`otp.test.js`) + Playwright E2E |
| `/verify` | Legacy payment verification callback fallback (redirects cleanly to `/` when unparameterized) | `Verify.jsx` | `POST /api/order/verify` | `order` | Optional | No | Playwright 5-viewport route audit |

---

## 3. Complete Admin Console Route & Feature Inventory

| Admin Route | Purpose | Admin Component | Backend API(s) | MongoDB Model(s) | Auth / RBAC | Verification Method |
| --- | --- | --- | --- | --- | --- | --- |
| Login Gate | Admin-only sign-in blocking regular customer tokens | `AdminLogin.jsx`, `AdminAuthContext.jsx` | `POST /api/user/admin/login`, `GET /api/user/me` | `user` | Admin RBAC (`role === 'admin'`) | Admin unit (`admin.test.jsx`) + Backend + Playwright E2E |
| `/` (Dashboard) | Live orders, sales, customers, reservations, stays, events, contacts, popular dishes, date filter, activity feed | `Dashboard.jsx` | `GET /api/order/analytics`, `GET /api/admin/dashboard` | `order`, `user`, `reservation`, `stayInquiry`, `eventInquiry`, `contact` | Admin JWT | Admin unit + Backend (`five-records-and-audit.test.js`) + Playwright E2E |
| `/orders` | Search/filter/paginate orders, inspect order details & UTR, update fulfillment status | `Orders.jsx` | `GET /api/order/list`, `POST /api/order/status` | `order` | Admin JWT | Backend + Playwright E2E |
| `/payments` | Direct UPI QR verification queue, search/filter, atomic Verify & Reject with mandatory reason + audit trail | `Payments.jsx` | `GET /api/order/upi/pending`, `PATCH /api/order/:id/upi/verify`, `PATCH /api/order/:id/upi/reject` | `order` | Admin JWT | Admin unit + Backend (`upi.test.js`) + Playwright E2E |
| `/list` | Search/filter menu items, toggle availability, edit dish modal, delete confirmation | `List.jsx` | `GET /api/food/list`, `PUT /api/food/:id`, `POST /api/food/remove` | `food` | Admin JWT | Backend (`api.test.js`) + Playwright E2E |
| `/add` | Create pure-veg dish with JPEG/PNG/WebP upload (5 MB max + magic-byte check) | `Add.jsx` | `POST /api/food/add` | `food` | Admin JWT | Backend (`reliability.test.js`) + Playwright E2E |
| `/reservations` | Search/filter table reservations & update status (`pending`, `confirmed`, `rejected`, `cancelled`, `completed`) | `Reservations.jsx` | `GET /api/reservations`, `PATCH /api/reservations/:id/status` | `reservation` | Admin JWT | Admin unit + Backend + Playwright E2E |
| `/stays` | Search/filter stay inquiries by room & status, view guest/night counts, update status | `StayInquiries.jsx` | `GET /api/accommodation/inquiries`, `PATCH /api/accommodation/inquiries/:id/status` | `stayInquiry` | Admin JWT | Backend + Playwright E2E |
| `/events` | Search/filter wedding & conference inquiries, view venue/guest details, update status | `Events.jsx` | `GET /api/events/inquiries`, `PATCH /api/events/inquiries/:id/status` | `eventInquiry` | Admin JWT | Backend + Playwright E2E |
| `/contacts` | Search/filter concierge contact messages (`new`, `in_progress`, `resolved`, `spam`), update status | `Contacts.jsx` | `GET /api/contact`, `PATCH /api/contact/:id/status` | `contact` | Admin JWT | Backend + Playwright E2E |
| `/customers` | Search customers, view order count & total spend, open Customer Activity modal, activate/suspend account | `Customers.jsx` | `GET /api/admin/customers`, `GET /api/admin/customers/:id`, `PATCH /api/admin/customers/:id/status` | `user`, `order`, `reservation`, `stayInquiry`, `eventInquiry` | Admin JWT | Admin unit + Backend + Playwright E2E |

---

## 4. Defects Discovered & Resolved During Final Master Audit

1. **Committed `backend/.env` Secret Exposure**: `backend/.env` was tracked in Git since initial commit `614568a` with a 13-char `JWT_SECRET` and `sk_test_...` key. **Fixed**: Untracked via `git rm --cached backend/.env` and added root + package `.gitignore` rules for `.env` / `.env.*` (`!.env.example`).
2. **Dashboard COD Revenue Double-Counting (`dashboardService.js`)**: `codRevenue` matched `{ $ne: ['$paymentMethod', 'Stripe'] }`, which erroneously included `UPI_QR` orders inside COD revenue. **Fixed**: Scoped `codRevenue` strictly to `{ $eq: ['$paymentMethod', 'COD'] }` and verified in `five-records-and-audit.test.js`.
3. **Cross-Customer Inquiry Email Filter Tightening**: `listMyReservations`, `cancelMyReservation`, `listMyStayInquiries`, and `listMyEventInquiries` matched `{ email: req.user.email }` without requiring `userId: null` on email-matched guest inquiries. **Fixed**: Restricted fallback email matching strictly to unclaimed guest records (`{ userId: null, email: req.user.email }`).
4. **Incorrect Restaurant Name on Empty Cart (`Cart.jsx`)**: Empty cart copy referenced `"The Second Wife restaurant"` instead of `"Utopia Pure Vegetarian Restaurant"`. **Fixed** and regression-tested in `app.test.jsx`.
5. **Client-Side Cart Max Quantity Cap (`StoreContext.jsx`)**: Guest/client cart lacked the 50-item per-dish cap enforced on the server. **Fixed** with toast feedback at 50 items.
6. **Contact Form Honeypot & Prototype Copy (`ContactPage.jsx`)**: Wired hidden `website` honeypot field in `ContactPage.jsx` to match backend anti-spam protection and updated hero copy for Prototype Mode consistency.
7. **Admin Console Feature Completeness**: Upgraded `Dashboard.jsx` (added unified resort KPIs, date range filter, and recent activity feed), `Orders.jsx` (UPI/COD payment badges + Order Details modal), `Reservations.jsx` (added `rejected` & `completed` statuses + search/filter), `StayInquiries.jsx`, `Events.jsx`, `Contacts.jsx` (search & filters), and `Customers.jsx` (search + Customer Activity modal).
8. **ESLint & Dependency Vulnerabilities**: Fixed all ESLint issues (`0 errors, 0 warnings` in both `frontend` and `admin`), added `"engines": { "node": ">=20.0.0" }` across all 3 `package.json` manifests, and patched 26 transitive npm vulnerabilities via safe `npm audit fix`.
