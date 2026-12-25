# Database Schema Documentation

## Collections
1. **`users`** (`backend/models/userModel.js`): `name`, optional sparse unique `username` (lowercase; never returned by APIs), unique `email`, nullable `password`, `authProvider` (`password | email_otp | hybrid`), `role` (`customer | admin`), `isActive`, `emailVerified`, `tokenVersion`, `refreshTokens[]`, `loginFailedAttempts`, `loginLockedUntil`, `cartData`, `lastLoginAt`.
2. **`otpChallenges`** (`backend/models/otpChallengeModel.js`): `email`, HMAC-SHA256 `otpHash`, `expiresAt` (TTL index), `attempts`, `maxAttempts`, `consumedAt`, `invalidatedAt`, `requestIp`. Partial unique index `uniq_active_otp_per_email`.
3. **`revokedTokens`** (`backend/models/revokedTokenModel.js`): `jti` (unique), `userId`, `expiresAt` (TTL).
4. **`orders`** (`backend/models/orderModel.js`): unique sparse `orderReference`, `userId`, `items[]`, `subtotal`, `taxRate`, `taxAmount`, `discount`, `deliveryCharge`, `amount`, `address`, `specialInstructions`, `adminNotes`, `status` (canonical + legacy), `statusHistory[]`, `payment`, `paymentMethod`, `paymentStatus`, `upiTransactionReference` (partial unique `uniq_active_upi_utr`), `idempotencyKey`.
5. **`rooms`**, **`roomAvailabilities`**, **`roomBookings`**, **`roomBookingGuests`**, **`roomBookingStatusHistories`** (`backend/src/modules/roomBookings/roomBooking.model.js`):
   - `Room`: 5 verified categories, `sampleTariffInr`, nullable `livePricePerNight` & `totalInventory`.
   - `RoomAvailability`: unique `{ roomCategory, date }` compound index.
   - `RoomBooking`: unique `bookingReference`, `userId`, customer info, room & dates, occupancy, pricing breakdown, `paymentMethod`, `paymentStatus`, `bookingStatus` (defaults to `Pending`), `bookingMode`, `inventoryReservedDates[]`, `adminNotes`, `idempotencyKey`, partial unique active overlap index & UTR index.
   - `RoomBookingGuest`: per-booking adult/child entries.
   - `RoomBookingStatusHistory`: append-only audit log indexed on `{ bookingId: 1, createdAt: -1 }`.
6. **`foods`**, **`reservations`**, **`stayInquiries`**, **`eventInquiries`**, **`contacts`**, **`galleries`**: preserved with existing indexes.
