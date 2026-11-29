# Production Admin Console Audit — THE UTOPIA RESORT & RESTAURANT

**Audit Date:** 2026-11-29  
**Live URL Tested:** `https://admin-restaurant-the-utopia-resort.vercel.app/`  
**Pre-Fix Live Commit:** `c466b27`  
**Post-Fix Live Commit Verified:** `a169e41` (bundle `/assets/index-CMg2W8fj.js`)  

---

## 1. Route-by-Route Live Production Verification (Unauthenticated Gate)

All 10 admin routes were navigated directly on `https://admin-restaurant-the-utopia-resort.vercel.app/` in headless Chromium.

| Route | HTTP Status | Unauthenticated Gate | Horizontal Overflow | Theme Toggle | Verification Scope |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `/` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/orders` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/payments` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/list` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/add` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/reservations` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/events` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/stays` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/contacts` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |
| `/customers` | `200` | Admin Login enforced | `0` | Present & Working | **Verified in Production** |

---

## 2. Authenticated Admin Workflows Status

| Workflow | Status | Scope | Notes |
| :--- | :---: | :--- | :--- |
| Admin Login, Non-Admin Rejection & Session Persistence | **PASS** (Local/Test DB) / **BLOCKED** (Prod) | Blocked in Production | Live Admin Vercel project has `VITE_API_URL` unset and no authorized production admin credentials were supplied |
| Unified Dashboard KPIs & COD/UPI Revenue Separation | **PASS** | Isolated Test DB + E2E | Fixed `getOrderAnalytics` and `updateStatus` so unverified UPI orders are never auto-marked paid or counted in `paidRevenue` |
| Order Management, Status Transitions & Details Modal | **PASS** | Isolated Test DB + E2E | Verified across 9 viewports in both Light and Dark mode |
| Direct UPI QR Verification, Rejection with Reason & Duplicate Protection | **PASS** | Isolated Test DB + E2E | Added defense-in-depth application-level duplicate UTR guard |
| Menu Management (List, Search, Add, Edit, Availability, Delete) | **PASS** | Isolated Test DB + E2E | Verified with synthetic items only |
| Reservations, Stay Inquiries, Weddings/Events, Contact Desk | **PASS** | Isolated Test DB + E2E | Status transitions (`confirmed`, `rejected`, `cancelled`) persisted in MongoDB |
| Customer Directory, Activity Modal & Synthetic Suspend/Reactivate | **PASS** | Isolated Test DB + E2E | Tested strictly on synthetic `utopia.audit.005@example.com` |
| Mobile Navigation Drawer (`<= 1080px`) & Drawer Theme Toggle | **PASS** | Local 9-Viewport Playwright | Fixed closed off-canvas sidebar visibility transition delay on viewport resize |
