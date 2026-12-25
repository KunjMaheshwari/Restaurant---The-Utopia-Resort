# Resort Content Inventory — The Utopia Resort & Restaurant

**Date:** 2026-12-25  
**Source Files Inspected:** `frontend/src/config/resortInfo.js`, `frontend/src/config/prototypeConfig.js`, `frontend/src/Context/StoreContext.jsx`, `render.yaml`, `backend/config/env.js`

| Item | Current Value in Repo | Location | Classification |
|---|---|---|---|
| **Brand Name** | `THE UTOPIA RESORT` | `resortInfo.js` | Existing prototype content |
| **Tagline** | `Stay Beyond Imagination` | `resortInfo.js` | Existing prototype content |
| **Restaurant Name** | `Utopia Pure Vegetarian Restaurant` | `resortInfo.js` | Existing prototype content |
| **Phone Number** | `+91 00000 00000 (Demo)` | `prototypeConfig.js` | Placeholder |
| **Primary Email** | `demo@theutopiaresort.example.com` | `prototypeConfig.js` | Placeholder |
| **Concierge Email** | `concierge-demo@theutopiaresort.example.com` | `prototypeConfig.js`, `render.yaml` | Placeholder |
| **Physical Address** | `Sample Heritage Highway, Sanchi Region, MP – 000000` | `prototypeConfig.js` | Placeholder |
| **Google Maps Link** | `/contact` (internal demo route) | `resortInfo.js` | Missing |
| **WhatsApp Number / Link** | `/contact` (internal demo route) | `resortInfo.js` | Missing |
| **Social Media Links** | Not configured | `Footer.jsx` | Missing |
| **Business / Dining Hours** | Not published | All pages | Missing |
| **5 Room Categories** | Suite, Premier, Cottage Family, Deluxe, Interconnected | `resortInfo.js`, Prisma | Existing prototype content |
| **Room Sample Tariffs** | ₹7,500 / ₹5,800 / ₹6,400 / ₹4,500 / ₹8,200 (*Sample*) | `resortInfo.js` | Placeholder |
| **Live Room Inventory Counts** | `null` in Prisma schema | `roomBooking.service.js` | Missing / Awaiting approval |
| **Property Facilities (6)** | Airport transfer, 24×7 room service, parking, pool, Wi-Fi, breakfast | `resortInfo.js` | Awaiting management approval |
| **Room Amenities (8)** | Hot/cold water, balconies, 32" TV, tea/coffee, water, toiletries, generator, laundry | `resortInfo.js` | Awaiting management approval |
| **Food Delivery Charge** | `50` INR (hardcoded in frontend; env `DELIVERY_CHARGE_INR` in backend) | `StoreContext.jsx:79`, `env.js:64` | Existing prototype content |
| **Tax / GST Rate** | `0%` (`TAX_RATE_PERCENT: 0` in `render.yaml`; not shown in frontend checkout) | `env.js:69`, `render.yaml:39` | Awaiting management approval |
| **Wedding / Event Capacities & Packages** | Not published | `WeddingEvents.jsx` | Missing |
| **Booking / Cancellation / Refund Policies** | No dedicated pages | App routes | Missing |
| **Privacy Policy & Terms** | No dedicated pages (referenced only in legacy password form) | `LoginPopup.jsx:513` | Missing |
| **UPI QR Asset** | `/assets/upi/utopia-upi-qr.png` (demo placeholder) | `prototypeConfig.js` | Placeholder |
