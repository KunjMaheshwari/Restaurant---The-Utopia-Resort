# System Architecture — The Utopia Resort & Restaurant

- **Customer SPA (`frontend/`)**: React 18 + Vite 5 deployed on Vercel (`https://the-utopia-resort-restaurant.vercel.app/`).
- **Admin SPA (`admin/`)**: React 18 + Vite 5 deployed on Vercel (`https://admin-restaurant-the-utopia-resort.vercel.app/`).
- **API Backend (`backend/`)**: Node.js >=20 (ESM), Express 4.18, modular monolith deployed on Render (`utopia-resort-api`).
- **Database**: MongoDB Atlas (`utopia-resort-prototype` while `PROTOTYPE_MODE=true`).
- **Email Provider**: Resend (primary when `PROTOTYPE_MODE=false` + `RESEND_API_KEY` + `RESEND_FROM_EMAIL`), SMTP fallback, safe mock/preview adapter in Prototype Mode or when credentials are unset.

## Core Modules
- **Auth & Email OTP**: `controllers/userController.js`, `services/authService.js`, `services/otpService.js`, `services/emailService.js`, `src/utils/adminProvision.js`.
- **Room Bookings (`src/modules/roomBookings/`)**: `Room`, `RoomAvailability`, `RoomBooking`, `RoomBookingGuest`, `RoomBookingStatusHistory`, atomic inventory reservation/release, booking-request fallback, CSV export, dashboard stats.
- **Food Orders**: `models/orderModel.js`, `services/orderService.js`, `controllers/orderController.js` with `orderReference`, canonical + legacy statuses, Direct UPI QR manual verification, CSV export.
- **Unified Dashboard Analytics**: `services/dashboardService.js` using MongoDB aggregations and strict collected-revenue accounting.
- **Safety Layer**: `PROTOTYPE_MODE` defaults to `true`; live SMTP/Resend/external redirects stay disabled until explicitly approved (`PROTOTYPE_MODE=false`).
