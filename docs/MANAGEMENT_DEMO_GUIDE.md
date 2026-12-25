# Management Demonstration Guide — The Utopia Resort & Restaurant

**Version:** Prototype Demo (`PROTOTYPE_MODE=true`)  
**Date:** 2026-12-25  
**Customer Website:** https://the-utopia-resort-restaurant.vercel.app/  
**Admin Console:** https://admin-restaurant-the-utopia-resort.vercel.app/  
**Backend API:** https://restaurant-the-utopia-resort.onrender.com/

> **Notice for Reviewers:** Prototype Mode is intentionally **enabled**. Sample prices, sample addresses/phone numbers, demo UPI QR placeholders, and pending-confirmation enquiries are for review only. No real bookings, charges, or guest emails are triggered.

## 1. Project Overview

The Utopia Resort & Restaurant platform is a unified heritage-luxury digital experience and management console built on:
- **Customer Website** (React + Vite on Vercel)
- **Admin Operations Console** (React + Vite on Vercel)
- **Backend API** (Node.js + Express + Prisma on Render)
- **Database, Auth & Storage** (Supabase PostgreSQL with Row Level Security, Supabase Auth 8-digit Email OTP, Supabase Storage `utopia-media` bucket)

## 2. Customer Website Walkthrough

1. **Homepage (`/`)**
   - Review the **Contemporary Indian Heritage Luxury** identity (Cormorant Garamond display headings, Manrope body/UI, sandstone/ivory/gold/charcoal palette, Light & Dark theme toggle).
   - Walk through the hero (`Request Your Stay` + `Explore Dining`), architectural intro, 5 room categories mosaic, pure vegetarian dining chapter, swimming pool chapter, weddings triptych, balanced asymmetric gallery preview, and footer.
2. **Accommodation Enquiry (`/stay`)**
   - Show all 5 room categories (`Suite Room`, `Premier Room`, `Cottage Family Room`, `Deluxe Room`, `Interconnected Room`) with verified facility highlights.
   - Demonstrate date validation (past check-in rejected, check-out must be after check-in, live night count), guest details, and the **Pending Confirmation** booking request workflow.
3. **Dining & Table Reservations (`/dining`)**
   - Show pure vegetarian menu categories, search, dish cards, cart additions, quantity steppers, and live total calculation.
   - Walk through `#reservations` (date, time slot, guest count, special requests) → recorded as **Pending Confirmation**.
4. **Food Ordering Flow (`/cart` → `/order` → `/myorders`)**
   - Demonstrate server-authoritative pricing, Demo Cash on Delivery, and Demo UPI QR placeholder submission with UTR validation (noting no real payment is processed).
5. **Experiences, Weddings & Events (`/experiences`, `/weddings`)**
   - Walk through pool, Utopia Salon, landscaped gardens, and customizable Mahal venue enquiry form with guest count & date validation.
6. **Gallery & Contact (`/gallery`, `/contact`)**
   - Filter gallery spaces, open fullscreen lightbox, navigate with arrow keys or swipe.
   - Review prototype contact details and honeypot-protected inquiry form.
7. **Customer Account (`/profile`, `/myorders`)**
   - Explain Supabase 8-digit Email OTP authentication (note: live OTP email testing is temporarily paused pending Resend sender domain verification and rate-limit window reset).

## 3. Admin Console Walkthrough

1. **Sign-In Gate** — Restricted management portal protected by Supabase Auth + server-side `admin_users` allowlist check (`/api/auth/supabase/admin/verify`).
2. **Dashboard (`/`)** — Unified KPI overview covering food orders, collected revenue, room bookings, reservations, weddings, contacts, customers, and recent activity.
3. **Food Orders (`/orders`)** — 9-card KPI grid (strictly separating **COD Collected**, **Verified UPI Revenue**, **Pending UPI Payments**, **Cancelled**, and **Total Collected Revenue**), search, filters, CSV export, status progression, and internal notes.
4. **UPI Payments (`/payments`)** — Independent verification queue where admins **Verify** or **Reject** (with mandatory reason) submitted UTR references. Unverified submissions never count as collected revenue.
5. **Room Bookings (`/room-bookings`)** — Separate room booking management view with 8 KPI cards, filters, status updates, payment verification, notes, and CSV export.
6. **Menu Management (`/list`, `/add`)** — Add/edit/remove pure vegetarian dishes, prices, availability toggles, featured flags, and image uploads via Supabase Storage (`utopia-media`, JPEG/PNG/WebP, max 5 MB).
7. **Reservations, Events, Stay Inquiries, Contacts & Customers** — Dedicated desks for status management, customer search, and activity history modal.

## 4. What Management Should Review & Decide

- Confirm visual identity, tone, and layout across desktop and mobile.
- Complete every item in [MANAGEMENT_APPROVAL_CHECKLIST.md](./MANAGEMENT_APPROVAL_CHECKLIST.md).
- Approve final photographs using [ASSET_REPLACEMENT_GUIDE.md](./ASSET_REPLACEMENT_GUIDE.md).
