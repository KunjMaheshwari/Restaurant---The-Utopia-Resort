# Food Order Workflow

## Customer Flow
1. Browse/search the pure vegetarian menu on `/dining`.
2. Add/adjust quantities in cart (persisted in `localStorage` for guests and synced atomically to MongoDB on sign-in).
3. Proceed to `/order`, enter delivery details + optional `specialInstructions`, choose `COD` or `UPI_QR` (with UTR).
4. Receive unique `orderReference` (`UTP-FD-YYYYMMDD-XXXXXX`).
5. Track status and resubmit corrected UTR (if rejected) on `/myorders` and `/profile`.

## Payment & Status Separation
- Order statuses: `Pending`, `Confirmed`, `Preparing`, `Ready`, `Out for Delivery`, `Delivered`, `Cancelled` (legacy `Food Processing` / `Out for delivery` remain supported).
- Payment statuses are tracked independently from order statuses.
- UPI UTR submissions **never** auto-verify; duplicate active/verified UTRs are blocked atomically by `uniq_active_upi_utr`.

## Admin Food Orders Console (`/orders`)
- Separate from Room Bookings (`/room-bookings`).
- Search by `orderReference`, UTR, customer name, email, phone, or dish.
- Filter by date range, payment method, payment status, and order status.
- View full order detail modal with inline UPI verify/reject controls, internal admin notes editor, and full status history timeline.
- Export filtered orders to CSV (`GET /api/order/export`).
- **Strict Revenue Accounting**: `totalCollectedRevenue` sums ONLY delivered/paid COD + verified UPI + paid Stripe (never pending, submitted, rejected, or cancelled orders).
