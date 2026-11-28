# SAMPLE DATA INVENTORY — PROTOTYPE MODE

**Date**: November 2026  
**Scope**: Complete inventory of all real business details replaced with clearly identifiable sample/demo values across `frontend/`, `admin/`, `backend/`, and deployment templates.

---

## 1. Replaced Business Information

| Information Category | Previous Value (Removed from App Source) | Prototype Sample Replacement |
|---|---|---|
| **Phone Number** | Real resort telephone number & `tel:` links | `+91 00000 00000 (Demo)` (routes internally to `/contact`) |
| **WhatsApp Redirect** | External `wa.me` chat link | Disabled — routes internally to `/contact` (`Demo Concierge Desk`) |
| **Email Addresses** | Personal/operational Gmail addresses & `mailto:` links | `demo@theutopiaresort.example.com` and `concierge-demo@theutopiaresort.example.com` |
| **Physical Address & PIN** | Real highway address & real PIN code | `Sample Heritage Highway, Sanchi Region, Madhya Pradesh – 000000 (Prototype Sample Address)` |
| **Room Tariffs & Booking Engine** | External ResAvenue search/payment URLs (`regCode`) | Illustrative sample tariffs (`₹4,500–₹8,200 / night (Sample)`) + internal `/stay#stay-inquiry` form |
| **External Website & PDFs** | `https://theutopiaresort.com/` menu PDF, salon brochure PDF, policy links, social links | Replaced with internal prototype routes (`/dining`, `/experiences`, `/weddings`, `/contact`, `/gallery`) |
| **SEO / JSON-LD Metadata** | Real URL, telephone, email, postal code, social `sameAs` | Prototype sample metadata + `noindex, nofollow` |
| **Admin Seed & Demo Accounts** | `admin@theutopiaresort.com` / `qa-admin@theutopiaresort.com` | `admin@theutopiaresort.example.com` / `qa-admin@theutopiaresort.example.com` |
| **Order Checkout Defaults** | Default PIN `464661` | Default demo PIN `000000` and `Sanchi Region (Demo)` |
| **Email Footer Template** | Real address, phone, and email in `notificationService.js` | Dynamically uses `DEMO_CONTACT` from `backend/config/prototypeConfig.js` |

---

## 2. Preserved Brand Identity & Visual Assets
- Resort name (`THE UTOPIA RESORT`), Royal Heritage Modernism design system, and authorized architectural/room/dining/pool/wedding visual assets in `frontend/public/assets/` are preserved intact so management can evaluate the authentic visual direction.
- Full production backend architecture (RBAC, MongoDB schemas/indexes, server-side pricing, Stripe webhook verification, Nodemailer SMTP) is preserved intact and safely gated behind `PROTOTYPE_MODE`.
