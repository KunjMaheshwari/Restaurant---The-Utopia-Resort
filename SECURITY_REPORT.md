# SECURITY REPORT — THE UTOPIA RESORT & RESTAURANT

**Status:** Hardened & Verified via Automated Security Tests  
**Date:** November 2026

---

## Critical & High Vulnerabilities Remediated

| Finding | Previous State | Remediation Implemented | Verification |
| --- | --- | --- | --- |
| Hardcoded MongoDB Credentials | Plaintext URI fallback in `backend/config/db.js` | Removed fallback; `MONGODB_URI` required via env validation (`config/env.js`) | Code review & `api.test.js` |
| Unprotected Admin Routes | `/api/food/add`, `/api/food/remove`, `/api/order/list`, `/api/order/status` had no auth | Enforced `authMiddleware` + `adminAuth` (JWT role + DB role re-check) | `api.test.js` (401/403 verified) |
| Client-Side Price Tampering | `orderController` trusted `req.body.amount` and `item.price` | Server queries `foodModel` by `_id`, validates availability, and calculates authoritative total | `api.test.js` (tampered total ignored) |
| Insecure Payment Verification | `/api/order/verify` allowed `success: "true"` without Stripe session and deleted orders on `false` | Requires auth + ownership + live Stripe session `payment_status === 'paid'`; added signed Stripe webhook (`POST /api/order/webhook`) | `api.test.js` (spoof rejected with 400) |
| Unrestricted File Uploads | Multer accepted any MIME/size and raw `originalname` | Allowlisted JPEG/PNG/WebP, 5MB cap, `crypto.randomUUID()` safe filenames | `middleware/upload.js` |
| Non-Expiring JWTs | `jwt.sign({ id }, secret)` without expiry | Added `expiresIn: JWT_EXPIRES_IN` (`7d` default) + `{ id, role }` claims | `controllers/userController.js` |
| Open CORS & Missing Headers | `cors()` open to all origins; no Helmet or rate limits | Added `helmet`, `ALLOWED_ORIGINS` CORS allowlist, `express-rate-limit` on auth/API/reservations | `backend/app.js` |
| Order Timestamp Bug | `default: Date.now()` evaluated once at boot | Fixed to `default: Date.now` function reference + indexes | `models/orderModel.js` |

---

## Remaining Operational Recommendations
1. Rotate any MongoDB/Stripe/JWT credentials that were previously committed in git history (`backend/.env` / old `config/db.js`).
2. Configure `ALLOWED_ORIGINS` strictly to your deployed Vercel frontend and admin URLs in production.
3. Configure Stripe Dashboard webhook endpoint pointing to `https://<your-api-domain>/api/order/webhook` for `checkout.session.completed` and `checkout.session.expired`.
