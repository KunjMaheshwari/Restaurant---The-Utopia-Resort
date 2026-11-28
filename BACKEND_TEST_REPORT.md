# BACKEND TEST REPORT & AUDIT SUMMARY — THE UTOPIA RESORT & RESTAURANT

**Date**: November 2026  
**Test Runner**: Vitest + Supertest + `mongodb-memory-server` (isolated in-memory MongoDB — zero production DB interaction)

---

## 1. Automated Test Execution Summary

| Workspace | Test File | Tests | Status |
|---|---|---|---|
| `backend/` | `tests/api.test.js` (Core API & backward compatibility) | 13 | ✅ 13/13 Passed |
| `backend/` | `tests/unit.test.js` (Services, pricing, GST, Stripe fixtures, sanitizer, validators) | 8 | ✅ 8/8 Passed |
| `backend/` | `tests/auth.test.js` (Register, refresh rotation, logout, reset, verify, RBAC) | 4 | ✅ 4/4 Passed |
| `backend/` | `tests/hospitality-and-admin.test.js` (Menu, cart, orders, reservations, stay, weddings, contact, dashboard, security) | 8 | ✅ 8/8 Passed |
| `backend/` | `tests/reliability.test.js` (Concurrency races, token expiry, cross-tenant isolation, magic-byte uploads, SMTP retries, webhook dedup) | 10 | ✅ 10/10 Passed |
| **Backend Subtotal** | **5 suites** | **43** | **✅ 43/43 Passed** |
| `frontend/` | `src/tests/app.test.jsx` | 5 | ✅ 5/5 Passed |
| `admin/` | `src/tests/admin.test.jsx` | 2 | ✅ 2/2 Passed |
| **Platform Total** | **7 suites** | **50** | **✅ 50/50 Passed** |

---

## 2. Phase 2 Reliability & Concurrency Scenarios Verified
- **5× simultaneous identical table reservations** → strictly `1×201`, `4×409`, 1 DB document; different guest for same slot succeeds (`201`).
- **4× simultaneous identical pending stay inquiries** → strictly `1×201`, `3×409`, 1 DB document.
- **4× simultaneous COD orders with identical `idempotencyKey`** → all return `200`/`201`, strictly 1 DB document.
- **4× simultaneous refresh-token rotation attempts** → strictly `1×200`, `3×401`.
- **Concurrent admin dispatch vs customer cancellation** → atomic state transition guarantees consistent final order state with no lost update.
- **3× concurrent duplicate Stripe `checkout.session.completed` webhooks** → strictly 1 atomic transition to `paid`.
- **Expired JWT (`401`), expired password reset token (`400`), expired email verification token (`400`)**.
- **Cross-customer isolation**: Customer B blocked (`403`) from Customer A's order read, order cancel, and reservation cancel.
- **File upload magic-byte verification**: Spoofed `<script>` file with `Content-Type: image/jpeg` rejected (`400`); valid PNG magic-byte upload accepted (`201`) and cleaned up.
- **Notification reliability**: Invalid email skipped safely, transient SMTP error retried (`attempts: 2`), permanent SMTP failure handled without throwing.

---

## 3. Related Reports
- [BACKEND_RELIABILITY_REPORT.md](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/BACKEND_RELIABILITY_REPORT.md)
- [BACKEND_SECURITY_FINDINGS.md](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/BACKEND_SECURITY_FINDINGS.md)
- [BACKEND_INTEGRATION_REPORT.md](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/BACKEND_INTEGRATION_REPORT.md)
- [BACKEND_API_DOCUMENTATION.md](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/BACKEND_API_DOCUMENTATION.md)
- [BACKEND_ARCHITECTURE.md](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/BACKEND_ARCHITECTURE.md)
- [BACKEND_ENVIRONMENT_VARIABLES.md](file:///Users/kunjmaheshwari/Desktop/Restaurant---The-Utopia-Resort/BACKEND_ENVIRONMENT_VARIABLES.md)
