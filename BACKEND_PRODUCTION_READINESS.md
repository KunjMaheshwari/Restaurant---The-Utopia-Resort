# BACKEND PRODUCTION READINESS — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026  
**Code Readiness**: ✅ Verified (`45/45` backend tests, `5/5` frontend tests, `2/2` admin tests, `frontend` & `admin` production builds passing).  
**Live Deployment Status**: ⏳ **Pending external infrastructure provisioning and live post-deploy verification.** Do not treat local/in-memory tests as proof of live cloud connectivity.

---

## 1. Pre-Deployment Checklist (External Infrastructure Required)

1. **MongoDB Atlas**
   - Provision dedicated cluster and database user with least-privilege `readWrite` role.
   - Configure IP allowlist (Render outbound IPs or secure VPC peering).
   - Enable automated daily backups.
   - **Existing Database Index Migration Note**: If deploying against an *existing* database that already has records in `reservations` or `stayinquiries`, check for pre-existing active duplicates before Mongoose builds the new partial unique indexes (`uniq_active_reservation_slot` and `uniq_pending_stay_inquiry`):
     ```js
     // Run in mongosh before deploying to an existing DB with legacy data
     db.reservations.aggregate([
       { $match: { status: { $in: ['pending', 'confirmed'] } } },
       { $group: { _id: { email: '$email', date: '$date', time: '$time' }, count: { $sum: 1 } } },
       { $match: { count: { $gt: 1 } } }
     ]);
     db.stayinquiries.aggregate([
       { $match: { status: 'pending' } },
       { $group: { _id: { email: '$email', roomCategory: '$roomCategory', checkIn: '$checkIn', checkOut: '$checkOut' }, count: { $sum: 1 } } },
       { $match: { count: { $gt: 1 } } }
     ]);
     ```

2. **Render Web Service (`render.yaml`)**
   - Connect `KunjMaheshwari/Restaurant---The-Utopia-Resort` (`master`), Root Directory: `backend`.
   - Configure required secrets: `MONGODB_URI`, `JWT_SECRET` (≥ 32 random chars), `FRONTEND_URL`, `ADMIN_URL`, `ALLOWED_ORIGINS`.
   - Configure optional integrations: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_NOTIFICATION_EMAIL`.
   - **Image Upload Persistence**: Render's default disk is ephemeral. Attach a **Render Persistent Disk** mounted at `backend/uploads` OR use external HTTPS `imageUrl`s (e.g., Cloudinary/S3) before uploading menu photos in production.

3. **Initial Admin Account**
   - Run one-time CLI seed from a secure shell with `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`:
     ```bash
     cd backend && npm run seed:admin
     ```

4. **Stripe Webhook & Manual Refund SOP**
   - Register `https://<render-domain>/api/order/webhook` in Stripe Dashboard for `checkout.session.completed` and `checkout.session.expired` events; copy signing secret into `STRIPE_WEBHOOK_SECRET`.
   - **Manual Refund Procedure**: Automated Stripe refunds are not implemented. When a paid Stripe order is cancelled, `status` becomes `Cancelled` while `paymentStatus` stays `paid`. Operations staff must issue the refund manually via the Stripe Dashboard using `order.stripeSessionId` and record the reference in internal accounting.

5. **Vercel Frontend & Admin Configuration**
   - Set `VITE_API_URL=https://<render-domain>` (no trailing slash) in both Vercel projects (`frontend` and `admin`) and redeploy.

---

## 2. Mandatory Post-Deploy Live Verification Steps
After Render, Atlas, and Vercel are provisioned, run:
1. `GET https://<render-domain>/api/health` → confirm HTTP `200`, `status: "ok"`, `database: "connected"`.
2. `node scripts/smokeTestProduction.mjs` against the deployed backend URL.
3. Verify SPA direct navigation & refresh on `https://the-utopia-resort-restaurant.vercel.app/stay` and `/dining` returns HTTP `200`.
4. Place a test COD order, verify admin login, verify reservation submission, and verify SMTP delivery (if configured).
