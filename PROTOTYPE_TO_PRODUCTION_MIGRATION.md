# PROTOTYPE TO PRODUCTION MIGRATION GUIDE

**Prerequisite**: Obtain written approval from The Utopia Resort management covering visual design, room/dining presentation, pricing, contact details, legal policies, and third-party integrations before executing any step below.

---

## 1. Information & Credentials Required from Resort Management
1. **Verified Business Details**: Official resort phone number(s), official WhatsApp Business number (if desired), official customer & concierge email addresses, official street address & PIN code, and legal entity/policy texts (Privacy, Refund, Cancellation, Terms).
2. **Room Tariffs & Booking Provider**: Confirmed decision on external booking engine (e.g., ResAvenue `regCode` & URLs) vs. direct inquiry workflow.
3. **Restaurant Menu & Pricing**: Approved pure vegetarian menu catalog, descriptions, final INR prices, delivery fee (`DELIVERY_CHARGE_INR`), and applicable GST percentage (`TAX_RATE_PERCENT`).
4. **Cloud Infrastructure & Secrets**:
   - **MongoDB Atlas**: Dedicated production cluster (`MONGODB_URI`) — never reuse the demo database.
   - **JWT Secret**: Fresh 32+ character random `JWT_SECRET`.
   - **Stripe (Optional)**: Approved `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (plus webhook registered at `/api/order/webhook`).
   - **SMTP Email**: Approved `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_NOTIFICATION_EMAIL`.
   - **Media Storage**: Render Persistent Disk or object storage (S3/Cloudinary) for admin-uploaded menu photos.

---

## 2. Step-by-Step Switch from Prototype Mode to Production Mode

1. **Backend (`backend/` & `render.yaml`)**:
   - Set `PROTOTYPE_MODE=false` explicitly in Render environment variables.
   - Populate `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `ADMIN_URL`, `ALLOWED_ORIGINS`, `BOOKING_PROVIDER_NAME`, `BOOKING_ENGINE_URL`, and approved `STRIPE_*` / `SMTP_*` variables.
   - Run `cd backend && npm run seed:admin` with the approved production admin credentials.

2. **Customer Frontend (`frontend/`)**:
   - Update `frontend/src/config/resortInfo.js` with management-approved contact details, official policy links, and approved booking URL (gated on `!PROTOTYPE_CONFIG.isPrototype`).
   - Update `frontend/index.html` SEO metadata & JSON-LD (remove `noindex, nofollow` and insert approved canonical URL and business schema).
   - Set `VITE_PROTOTYPE_MODE=false` and `VITE_API_URL=https://<render-backend-domain>` in Vercel Project Settings and redeploy.

3. **Admin Console (`admin/`)**:
   - Set `VITE_PROTOTYPE_MODE=false` and `VITE_API_URL=https://<render-backend-domain>` in Vercel Admin Project Settings and redeploy.

4. **Post-Switch Verification**:
   - Confirm `GET /api/config/mode` returns `prototypeMode: false` and `GET /api/health` returns `200 ok`.
   - Confirm the prototype banner no longer displays on Customer and Admin apps.
   - Run `node scripts/smokeTestProduction.mjs` and verify live COD/Stripe, SMTP delivery, and SPA route refreshes.
