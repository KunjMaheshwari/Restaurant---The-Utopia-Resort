# Room Booking Workflow

## Customer Flow (`/stay`)
1. Browse all 5 verified room categories (`Suite Room`, `Premier Room`, `Cottage Family Room`, `Deluxe Room`, `Interconnected Room`), images, descriptions, and facilities.
2. Select room category, check-in/check-out dates, rooms, adults, children, payment preference (`PAY_AT_RESORT` or `UPI_QR`), and special requests.
3. Authenticate via **Email OTP** (clicking "Sign In with Email OTP" opens the OTP tab without losing form data).
4. Submit `POST /api/room-bookings` → creates `RoomBooking` with unique `UTP-RM-YYYYMMDD-XXXXXX` reference and status **`Pending`** (never auto-confirmed).
5. Track or cancel booking in **My Profile** (`/profile`).

## Inventory & Pricing Honesty
- If resort management has **not** configured `RoomAvailability` rows or `Room.livePricePerNight`, the system runs in **`booking_request`** mode (`Pending Confirmation`, `isSamplePricing: true`). No live inventory or live room prices are invented.
- Once management configures `RoomAvailability` via `PUT /api/room-bookings/admin/availability`, atomic `$inc` guards prevent overbooking and automatically release inventory on cancellation or rejection.

## Admin Flow (`/room-bookings`)
- Search by reference, customer name, email, or phone.
- Filter by room category, check-in date range, booking status (`Pending`, `Confirmed`, `Rejected`, `Cancelled`, `Checked In`, `Checked Out`, `Completed`), and payment status (`Pending`, `Submitted`, `Verified`, `Rejected`, `Refunded`).
- Inspect full details modal (customer, dates, guests, pricing, status, payment, internal notes, append-only activity history).
- Update status or payment status (triggers non-blocking deduplicated email notification).
- Export filtered bookings as formula-injection-safe CSV (`GET /api/room-bookings/admin/export`).
- KPI cards read directly from MongoDB (`GET /api/room-bookings/admin/stats`); only `Verified` non-cancelled bookings count toward Booking Revenue.
