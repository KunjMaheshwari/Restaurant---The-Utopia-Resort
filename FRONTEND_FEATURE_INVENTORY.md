# FRONTEND FEATURE INVENTORY — THE UTOPIA RESORT

Complete mapping of all Stage 1 customer (`frontend/`) and administrator (`admin/`) user journeys and their backend persistence contracts.

| Feature | Route | User Journey | Required Backend API | Persistence & Admin Management |
| --- | --- | --- | --- | --- |
| Editorial Homepage | `/` | Browse hero, ResAvenue bar, heritage story, 5 room categories, pure veg dining preview, pool, weddings, gallery preview, concierge | Static verified resort metadata + optional `/api/gallery` | Managed via Admin Gallery & Rooms |
| Stay & Rooms | `/stay` | Explore 5 room categories, launch ResAvenue (`regCode=VGTT0420`), or submit custom stay inquiry | `GET /api/accommodation/rooms`, `POST /api/accommodation/inquiries` | MongoDB `stayinquiries`; Admin `/stays` |
| Pure Veg Restaurant & Menu | `/dining` | Search, filter by category, sort by price/name, inspect dish, add/remove from cart | `GET /api/food/list` & `GET /api/menu` | MongoDB `foods`; Admin `/list` & `/add` |
| Table Reservations | `/dining#reservations` | Submit dining date, time slot, guest count, special requests | `POST /api/reservations` | MongoDB `reservations`; Admin `/reservations` |
| Weddings, Banquets & Conferences | `/weddings` | Browse Mahal/banquet/decor photos, submit event inquiry | `POST /api/events/inquiries` | MongoDB `eventinquiries`; Admin `/events` |
| General Contact | `/contact` | Click-to-call, dual emails, WhatsApp, Maps, submit message | `POST /api/events/inquiries` | MongoDB `eventinquiries`; Admin `/events` |
| Official Gallery | `/gallery` | Category filtering, fullscreen lightbox, keyboard & swipe navigation | Local official assets + `GET /api/gallery` | MongoDB `galleryitems` |
| Persistent Cart | `/cart` | Guest `localStorage` cart, auto-merge on login, steppers, clear confirmation | `POST /api/cart/{get,add,remove,clear}` | MongoDB `users.cartData` |
| Secure Checkout | `/order` | Address validation, COD or Stripe, server-side pricing, idempotency | `POST /api/order/{place,placecod}` | MongoDB `orders`; Admin `/orders` |
| Payment Verification | `/verify` | Authenticated verification of Stripe checkout session | `POST /api/order/verify`, `POST /api/order/webhook` | MongoDB `orders` |
| Order History & Quick Reorder | `/myorders` | Track order lifecycle, reorder available items | `POST /api/order/userorders` | MongoDB `orders` |
| Guest Profile & Auth | `/profile`, Login modal | Register, sign in, view account profile, sign out | `POST /api/user/{register,login}`, `GET /api/user/me` | MongoDB `users` |
| Admin Console | `admin/*` | RBAC sign-in, live dashboard analytics, menu CRUD, orders, reservations, events, stays, customers | `/api/order/analytics`, `/api/admin/customers`, `/api/events/inquiries`, `/api/accommodation/inquiries` | Role-gated (`role === 'admin'`) |
