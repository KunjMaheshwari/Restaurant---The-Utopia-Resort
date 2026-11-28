# SECURITY AUDIT — THE UTOPIA RESORT & RESTAURANT

**Status:** **PASS** (13/13 Automated Security & API Tests Verified)

| Control | Implementation | Verification |
| --- | --- | --- |
| Database Credentials | Removed hardcoded URI fallback; `MONGODB_URI` strictly required via `config/env.js` | **PASS** |
| Password Storage | `bcrypt` with 12 salt rounds; password excluded from `/api/user/me` & `/api/admin/customers` | **PASS** |
| JWT & Expiry | Signed with `JWT_SECRET`, `expiresIn: JWT_EXPIRES_IN` (`7d`), carries `{ id, role }` | **PASS** |
| RBAC Admin Protection | `authMiddleware` + `adminAuth` re-verifying DB `role === 'admin'` on all admin routes | **PASS** (`401`/`403` tested) |
| Server-Side Order Pricing | `orderController` queries `foodModel` by `_id`; ignores tampered client `amount`/`price` | **PASS** (tested in Vitest & Playwright) |
| Idempotent Orders | Per-user `idempotencyKey` prevents duplicate orders on double-submit | **PASS** |
| Stripe Webhooks & Verification | Signed `stripe.webhooks.constructEvent` on `/api/order/webhook`; `/api/order/verify` rejects spoofed `success: "true"` without verified session | **PASS** (live Stripe sandbox keys **BLOCKED** pending production env secrets) |
| CORS, Helmet & Rate Limiting | Restricted `ALLOWED_ORIGINS`, `helmet`, tiered `express-rate-limit` on auth/API/inquiries | **PASS** |
| File Uploads | Multer allowlist (JPEG/PNG/WebP), 5MB cap, `crypto.randomUUID()` safe filenames | **PASS** |
