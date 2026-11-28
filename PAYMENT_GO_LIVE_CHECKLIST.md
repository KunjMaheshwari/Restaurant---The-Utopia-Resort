# STRIPE PAYMENT GO-LIVE CHECKLIST — THE UTOPIA RESORT

**Current State:** Code & webhook signature verification implemented and tested; **live mode NOT activated** pending owner authorization and production credentials.

## Pre-Activation Steps (Owner Required)
1. **Test Mode Verification**:
   - Configure `STRIPE_SECRET_KEY=sk_test_...` and `STRIPE_WEBHOOK_SECRET=whsec_...` on staging backend.
   - Register webhook endpoint `https://<staging-api>/api/order/webhook` in Stripe Test Dashboard for `checkout.session.completed` and `checkout.session.expired`.
   - Complete 1 test checkout using Stripe test card `4242 4242 4242 4242` and verify order transitions from `paymentStatus: 'pending'` → `'paid'`.
   - Cancel 1 test checkout and verify order transitions to `paymentStatus: 'cancelled'` without deleting the audit record.
2. **Production Activation (Only After Owner Sign-Off)**:
   - Replace `STRIPE_SECRET_KEY` with live `sk_live_...` key in Render environment variables.
   - Create live webhook endpoint `https://<prod-api>/api/order/webhook` in Stripe Live Dashboard and set `STRIPE_WEBHOOK_SECRET`.
   - Verify COD remains available independently of Stripe availability.
3. **Security Guarantees Verified in Code**:
   - Prices and totals are always calculated server-side from MongoDB `foodModel`.
   - Webhook handler verifies `stripe.webhooks.constructEvent` on raw request body before `express.json()`.
   - Duplicate webhook deliveries are idempotent (`paymentStatus: { $ne: 'paid' }`).
   - `/api/order/verify` requires authentication, order ownership, and live Stripe `payment_status === 'paid'`.
