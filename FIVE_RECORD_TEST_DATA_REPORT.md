# Five-Record Synthetic Test Data Report

**Seeder Script**: `backend/scripts/seedFiveRecordTestSuite.js` (`npm run seed:e2e`)  
**Automated Verification Suite**: `backend/tests/five-records-and-audit.test.js` (**5/5 passed**)  
**Isolated Test Database**: `utopia_resort_e2e_test` (in-memory `MongoMemoryServer` during automated runs; strict `assertIsolatedTestDatabase()` guard refuses to execute against any non-`*_test` database).

---

## 1. Five Synthetic Customer Profiles

| # | Name | Email | Phone | Auth Provider | Email Verified |
| --- | --- | --- | --- | --- | --- |
| 1 | Aarav Sharma | `aarav.test1@example.com` | `+919000000001` | `hybrid` | `true` |
| 2 | Riya Verma | `riya.test2@example.com` | `+919000000002` | `email_otp` | `true` |
| 3 | Kabir Patel | `kabir.test3@example.com` | `+919000000003` | `password` | `true` |
| 4 | Meera Singh | `meera.test4@example.com` | `+919000000004` | `email_otp` | `true` |
| 5 | Arjun Mehta | `arjun.test5@example.com` | `+919000000005` | `password` | `false` |

*(No plaintext passwords exist in source control; random 48-hex-char CSPRNG secrets are hashed with bcrypt at runtime.)*

---

## 2. Records Created Per Entity & Variations

| Entity | Records Created | Variations Covered |
| --- | --- | --- |
| **Customers** | **5** | Verified/unverified, `password` / `email_otp` / `hybrid` providers |
| **Pure-Veg Menu Items** | **5** | `Pure Veg` (₹350, featured), `North Indian` (₹260), `Tandoor` (₹390, featured), `Noodles` (₹240), `Deserts` (₹190, `available: false`); 100% vegetarian |
| **Orders (Total)** | **7** (5 core archetypes + 2 extra UPI states) | 1) COD `Food Processing` (`₹750`), 2) COD `Delivered` & `paid` (`₹570`), 3) UPI `submitted` (`₹440`, UTR `500000000001`), 4) UPI `rejected` (`₹530`, UTR `500000000002` + reason), 5) UPI `verified` `Out for delivery` (`₹660`, UTR `500000000003`), 6) UPI `pending` UTR (`₹290`), 7) UPI `verified` `Delivered` (`₹830`, UTR `500000000005`) |
| **UPI Payment Records** | **5** | `pending` (1), `submitted` (1), `rejected` (1), `verified` (2) |
| **Table Reservations** | **5** | Dates `2027-03-10` to `2027-03-20`; times `13:30`–`20:30`; guests `2, 4, 6, 8, 10`; statuses `pending`, `confirmed`, `rejected`, `cancelled`, `completed` |
| **Stay Inquiries** | **5** | All 5 rooms (`Suite Room`, `Premier Room`, `Cottage Family Room`, `Deluxe Room`, `Interconnected Room`); `1–4` nights; `1–4` adults & `0–3` children; statuses `pending`, `contacted`, `confirmed`, `cancelled` |
| **Wedding / Event Inquiries** | **5** | `Royal / Mahal Wedding` (420 guests, `new`), `Wedding Reception & Banquet` (250, `contacted`), `Anniversary / Social Celebration` (75, `confirmed`), `Corporate Conference & Meeting` (60, `archived`), `Poolside Haldi & Mehendi` (150, `new`) |
| **Contact Messages** | **5** | Airport pickup (`new`), Jain dining (`in_progress`), Pool hours (`resolved`), Pre-wedding shoot (`new`), Sample spam (`spam`) |

---

## 3. Idempotency & Cleanup Outcome

- **Idempotency**: Verified in `five-records-and-audit.test.js` by running `seedFiveRecordSuite()` twice consecutively and asserting identical document counts.
- **Selective Cleanup**: Verified `cleanupFiveRecordSuite()` (`--cleanup` CLI flag) removes **only** records tagged `[E2E-5REC]` / `e2e-5rec-order-*` while leaving unrelated baseline menu items, admin users, and customer inquiries completely untouched.
- **Post-Test Database State**: All automated test runs executed inside ephemeral `MongoMemoryServer` instances (`utopia_resort_e2e_test`) that were cleanly torn down after verification; zero test records were written to any production or shared database.
