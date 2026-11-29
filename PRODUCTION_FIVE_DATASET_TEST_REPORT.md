# Five Distinct Synthetic Dataset Test Report

**Audit Date:** 2026-11-29  
**Test Suite:** `backend/tests/production-five-dataset-audit.test.js`  
**Audit Run ID:** `AUDIT-RUN-2026-11-29`  
**Execution Environment:** Isolated in-memory MongoDB (`mongodb-memory-server`) — zero real/production records touched.  
**Result:** **5 / 5 Passed (`100%`)**

---

## Dataset Matrix

| # | Synthetic Customer Identity | Workflows & State Transitions Verified | Result |
| :---: | :--- | :--- | :---: |
| 1 | `utopia.audit.001@example.com` | Email OTP request → cooldown `429` → wrong OTP `400` → valid OTP verify → COD order (`₹690`) → Admin `Delivered` → Table reservation + duplicate `409` → Admin `confirmed` → `Suite Room` stay inquiry → `Destination Wedding` inquiry → Concierge contact | **PASS** |
| 2 | `utopia.audit.002@example.com` | Uppercase email normalization → Direct UPI QR invalid UTR `400` → valid synthetic UTR (`AUDITUTR20260002`, `₹370`) → self-verify blocked `403` → Admin UPI `verified` → Reservation cancelled by customer → `Premier Room` stay → `Reception / Banquet` event | **PASS** |
| 3 | `utopia.audit.003@example.com` | Duplicate UTR (`AUDITUTR20260002`) blocked `409` → Unique UTR (`AUDITUTR20260003A`, `₹370`) → Admin UPI `rejected` with reason → Customer resubmits (`AUDITUTR20260003B` → `submitted`) → Reservation Admin `rejected` → `Cottage Family Room` stay → `Corporate Conference` event | **PASS** |
| 4 | `utopia.audit.004@example.com` | Unavailable dish blocked `400` → Valid COD order placed & customer `Cancelled` (excluded from revenue) → Contact honeypot spam trap (`200`, not persisted) → `Deluxe Room` stay inquiry | **PASS** |
| 5 | `utopia.audit.005@example.com` | `Interconnected Room` stay inquiry → Cross-customer isolation (`403`/`404` on Dataset 1 order/reservation) → Admin RBAC `403` → NoSQL `$ne` injection `400` → Dashboard & Analytics consistency (`totalSales: ₹1430`, `paidRevenue: ₹1060`, `codSales: ₹690`, `verifiedUpiSales: ₹370`, `pendingUpiSales: ₹370`) → Admin suspend/reactivate synthetic Dataset 5 → Safe cleanup removing ONLY `utopia.audit.001..005@example.com` while proving baseline non-audit record (`existing.guest@example.com`) survived untouched | **PASS** |
