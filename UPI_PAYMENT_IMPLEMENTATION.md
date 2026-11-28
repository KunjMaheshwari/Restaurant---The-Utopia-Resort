# Direct UPI QR Code Payment — Implementation Guide

**Project**: The Utopia Resort & Restaurant  
**Payment Model**: Direct UPI QR Code + Manual UTR Verification (plus Cash on Delivery)  
**Third-Party Gateways**: None (Stripe, Razorpay, and Cashfree are disabled and excluded from checkout)  
**Current Mode**: **PROTOTYPE MODE (`PROTOTYPE_MODE=true` by default)** — real payment collection is disabled until management approval.

---

## 1. QR Code Asset Location & Handling

| Property | Value |
| --- | --- |
| Expected Official Asset Path | `frontend/public/assets/upi/utopia-upi-qr.png` |
| Public Runtime URL | `/assets/upi/utopia-upi-qr.png` |
| Current Asset Status | **Not yet placed** (awaiting official verified business UPI QR code from The Utopia Resort management) |
| Rendering Component | `frontend/src/components/ui/UpiQrPanel.jsx` + `UpiQrPanel.css` |

### Display Requirements Enforced
- Uses `object-fit: contain` on a square white quiet-zone container (`padding: 1rem`, `#ffffff` background) so the QR code is never cropped and preserves its exact original aspect ratio.
- Scannable sizing across desktop, tablet, and mobile viewports (`max-width: 240px`, full-width centered on narrow screens).
- Provides a **Download QR Code** action when real UPI collection is active (`!isPrototype && qrAvailable`).
- Never generates, alters, or fabricates a scannable QR code or UPI ID.
- In Prototype Mode (or if `utopia-upi-qr.png` is not present), displays a clearly labelled **DEMO UPI QR PLACEHOLDER** stating that actual payment collection is disabled until management provides the verified business QR image.

---

## 2. Customer Checkout & Payment Workflow

Checkout (`frontend/src/pages/PlaceOrder/PlaceOrder.jsx`) offers exactly **two** payment options:

1. **Cash on Delivery (COD)** — `POST /api/order/placecod`
2. **UPI QR Payment** — `POST /api/order/placeupi`

### UPI QR Customer Flow
1. Customer fills delivery details (name, email, phone, room/street address, city, state, pincode) and selects **UPI QR Payment**.
2. Checkout displays:
   - Exact payable total (calculated from cart items + delivery fee)
   - Official UPI QR image (or **DEMO UPI QR PLACEHOLDER** in Prototype Mode)
   - Step-by-step instructions for Google Pay, PhonePe, Paytm, BHIM, or any UPI app
   - UTR / UPI Transaction Reference input (`12–22` uppercase alphanumeric characters, e.g. `412345678901`)
   - Required notice:
     > *“After completing your payment, enter your UPI transaction reference number to submit your order. Your payment will be verified by the resort.”*
3. Customer submits the order. The backend validates the UTR format, checks atomically for duplicate UTRs across active (`submitted`/`verified`) orders, clears the cart, and creates the order with:
   - `paymentMethod: 'UPI_QR'`
   - `paymentStatus: 'submitted'`
   - `payment: false` (never auto-marked paid/verified)
   - `upiTransactionReference` (normalized uppercase)
   - `paymentSubmittedAt` timestamp
4. In **My Orders** (`/myorders`) and **Profile** (`/profile`), the customer sees payment method, payment status badge, submitted UTR, and rejection reason (if rejected).
5. If an admin rejects a UPI payment (e.g., typo in UTR), the customer can **resubmit a corrected UTR** directly on the existing order via `POST /api/order/:id/upi-payment` without creating a duplicate order.

---

## 3. Payment Statuses & State Transitions

| Status | Meaning | `order.payment` (Paid Flag) |
| --- | --- | --- |
| `pending` | UPI order created without a submitted UTR yet | `false` |
| `submitted` | Customer submitted a UTR; awaiting manual resort verification | `false` |
| `verified` | Resort admin confirmed payment receipt in bank/UPI statement | `true` |
| `rejected` | Resort admin rejected the submitted UTR with a mandatory reason | `false` |

### Allowed Transitions & Guards
- `pending` / `rejected` → `submitted`: Customer submits a valid, unique UTR via `POST /api/order/:id/upi-payment` (blocked on `Cancelled` or already `verified` orders).
- `submitted` → `verified`: Admin verifies atomically via `PATCH /api/order/:id/upi/verify` (atomic `findOneAndUpdate` ensures concurrent verify calls cannot double-verify — second call returns `409 Conflict`).
- `submitted` → `rejected`: Admin rejects atomically via `PATCH /api/order/:id/upi/reject` with a mandatory `reason` (minimum 3 characters).
- Duplicate UTR protection: MongoDB partial unique index `uniq_active_upi_utr` on `{ upiTransactionReference: 1 }` for `{ paymentStatus: { $in: ['submitted', 'verified'] } }` plus pre-write checks prevent two active orders from sharing the same UTR (`409 Conflict`).

---

## 4. Backend Architecture & API Endpoints

| Endpoint | Auth | Purpose |
| --- | --- | --- |
| `POST /api/order/placeupi` | Customer JWT | Place a dining order with `paymentMethod: 'UPI_QR'`, validate & record UTR, set `paymentStatus: 'submitted'`, `payment: false`. |
| `POST /api/order/:id/upi-payment` | Customer JWT (owner) | Submit or resubmit a corrected UTR on a `pending` or `rejected` UPI order without duplicating the order. |
| `GET /api/order/upi/pending` | Admin JWT | List UPI orders filtered by `paymentStatus` (`submitted`, `pending`, `verified`, `rejected`, `all`) and optional search (UTR, guest name, email). |
| `PATCH /api/order/:id/upi/verify` | Admin JWT | Atomically mark a `submitted` UPI order as `verified` (`payment: true`) and stamp `paymentVerifiedAt`, `paymentVerifiedBy`, `paymentVerifiedByEmail`. |
| `PATCH /api/order/:id/upi/reject` | Admin JWT | Atomically mark a `submitted` UPI order as `rejected` (`payment: false`) with mandatory `paymentRejectionReason` and verifier audit fields. |

### Order Schema Audit Fields (`backend/models/orderModel.js`)
- `paymentMethod`: `'COD' | 'UPI_QR' | 'ONLINE'` (legacy `'ONLINE'` retained for historical records only)
- `paymentStatus`: `'pending' | 'submitted' | 'verified' | 'rejected' | 'paid' | 'failed' | 'refunded'`
- `upiTransactionReference`: `String` (uppercase alphanumeric, 12–22 chars)
- `paymentSubmittedAt`: `Date`
- `paymentVerifiedAt`: `Date`
- `paymentVerifiedBy`: `ObjectId` (ref `user`)
- `paymentVerifiedByEmail`: `String`
- `paymentRejectionReason`: `String`

### Dashboard Revenue Integration
- `backend/services/dashboardService.js` includes `paymentStatus: 'verified'` in `paidRevenue` and tracks `upiRevenue` separately for verified UPI QR orders.

---

## 5. Admin UPI Payment Verification Workflow

Accessible in the Admin Console at **`/payments`** (**UPI Payments** in the sidebar):
- Filter by `Awaiting Verification (Submitted)`, `Pending UTR`, `Verified`, `Rejected`, or `All UPI Orders`.
- Search by UTR, customer name, or email.
- Inspect Order ID, Order Status, Customer Name/Email/Phone, Payable Amount, Submitted UTR + timestamp, and Payment Status badge.
- Click **Verify** after confirming the exact amount and UTR in the resort's UPI business app / bank statement.
- Click **Reject** to open the rejection modal, enter a mandatory reason (e.g., *“UTR not matched in bank statement”* or *“Amount mismatch”*), and notify the customer in their order history so they can submit a corrected UTR.
- Displays verifier audit trail (`paymentVerifiedByEmail` and `paymentVerifiedAt`) for every processed payment.

---

## 6. Prototype Restrictions & Safety Controls

- `PROTOTYPE_MODE=true` (backend) and `VITE_PROTOTYPE_MODE=true` (frontend & admin) remain the fail-safe defaults.
- Live Stripe checkout is disabled (`allowLiveStripe: false` in `backend/config/prototypeConfig.js`).
- Real UPI payment collection is disabled (`realUpiCollectionEnabled: false`) and the **DEMO UPI QR PLACEHOLDER** is shown instead of a real payment QR.
- UPI deep links (`upi://pay?...`) remain disabled (`upiDeepLinkEnabled: false`) because no verified business UPI ID or merchant name has been provided by the resort.

---

## 7. Steps to Enable Real UPI Collection After Resort Approval

1. Obtain formal written approval from The Utopia Resort management to move from Prototype Mode to Production.
2. Receive the resort's **official verified business UPI QR code image** and save it without modification to:
   ```
   frontend/public/assets/upi/utopia-upi-qr.png
   ```
3. Verify the QR image scans cleanly on Google Pay, PhonePe, Paytm, and BHIM and displays the official resort merchant account name.
4. *(Optional)* If mobile `upi://pay` deep links are desired later, obtain the verified UPI ID (`pa`) and official merchant display name (`pn`) from management before enabling `upiDeepLinkEnabled`.
5. Set environment variables in production hosting:
   - Backend (Render): `PROTOTYPE_MODE=false`
   - Frontend (Vercel): `VITE_PROTOTYPE_MODE=false`
   - Admin (Vercel): `VITE_PROTOTYPE_MODE=false`
6. Run a ₹1 live verification test order end-to-end (scan QR → submit UTR → verify in Admin `/payments` → confirm `UPI Verified` in customer `/myorders`).

---

## 8. Limitations of Manual Direct UPI QR Verification

- **No instant automatic confirmation**: Because no payment gateway or bank webhook API is integrated, staff must manually cross-check the submitted UTR and amount against the resort's UPI business app or bank statement before clicking **Verify**.
- **Manual refund handling**: If a verified UPI order is later cancelled or adjusted, refunds must be issued manually from the resort's UPI/bank account outside the web application.
- **Staff response time**: Orders paid via UPI remain in `UPI Submitted · Pending Verification` until an authorized admin verifies or rejects them; staff should monitor `/payments` regularly during kitchen hours.
- **No automated amount lock on static QR**: A static printed/image QR lets customers type the payable amount manually in their UPI app, so admins should always verify both the **UTR** and the **exact rupee amount** before approving.
