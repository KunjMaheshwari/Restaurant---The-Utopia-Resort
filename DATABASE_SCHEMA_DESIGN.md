# Database Schema Design — The Utopia Resort & Restaurant

## 1. Existing Collections (Preserved & Safely Extended)

### `users` (`userModel.js`)
- Added `username`: optional `String` (lowercase, trimmed, sparse unique index) to support admin login by username (`namami`) without requiring email format.
- Added `loginFailedAttempts` (`Number`, default `0`) and `loginLockedUntil` (`Date`, default `null`) for account-level brute-force protection.
- Existing `email`, `password` (nullable for OTP-only accounts), `authProvider` (`password | email_otp | hybrid`), `role` (`customer | admin`), `isActive`, `emailVerified`, `tokenVersion`, `refreshTokens`, `cartData`, `lastLoginAt` preserved unchanged.

### `otpChallenges` (`otpChallengeModel.js`)
- Stores ONLY HMAC-SHA256 hash (`otpHash`), never raw OTP.
- TTL index on `expiresAt` (`expireAfterSeconds: 0`).
- Partial unique index `uniq_active_otp_per_email` enforces at most one active challenge per email.

### `orders` (`orderModel.js`)
- Added `orderReference` (unique sparse `String`, e.g. `UTP-FD-YYYYMMDD-XXXXXX`).
- Added `discount` (`Number`, default `0`, min `0`).
- Added `specialInstructions` (`String`, max `500`).
- Added `adminNotes` (`String`, max `600`).
- Status enum supports canonical statuses (`Pending`, `Confirmed`, `Preparing`, `Ready`, `Out for Delivery`, `Delivered`, `Cancelled`) + legacy (`Food Processing`, `Out for delivery`).
- Payment status enum supports canonical (`Pending`, `Submitted`, `Verified`, `Rejected`, `Refunded`) + legacy (`pending`, `submitted`, `verified`, `rejected`, `paid`, `failed`, `cancelled`).
- Existing `uniq_active_upi_utr` partial unique index prevents duplicate active/verified UTR submissions atomically.

## 2. New Room Booking Collections (`backend/src/modules/roomBookings/roomBooking.model.js`)

### `rooms` (`Room`)
- `slug` (unique), `name` (enum of 5 verified categories), `description`, `images[]`, `facilities[]`, `sizeSqFt`, `bedType`, `maxAdults`, `maxChildren`.
- `sampleTariffInr` (illustrative demo price, clearly labeled when `PROTOTYPE_MODE=true`).
- `livePricePerNight` (`Number | null`, default `null` — never invented!).
- `totalInventory` (`Number | null`, default `null` — never invented!).
- `isActive` (`Boolean`).

### `roomAvailabilities` (`RoomAvailability`)
- `roomCategory` (indexed enum), `date` (`YYYY-MM-DD`).
- `totalRooms` (`Number`, min `0`), `reservedRooms` (`Number`, min `0`), `blockedRooms` (`Number`, min `0`), `isBlocked` (`Boolean`).
- Unique compound index: `{ roomCategory: 1, date: 1 }`.
- Used ONLY when resort management configures inventory rows (`totalRooms > 0`). Atomic conditional updates prevent overbooking races.

### `roomBookings` (`RoomBooking`)
- `bookingReference` (unique, `UTP-RM-YYYYMMDD-XXXXXX`).
- `userId` (Customer ID, indexed).
- `customerName`, `email` (lowercase, indexed), `phone`.
- `roomId` (ref `Room`, optional), `roomCategory` (5 verified categories, indexed), `numberOfRooms` (min `1`, max `20`).
- `checkIn`, `checkOut` (`YYYY-MM-DD`, indexed), `nights` (min `1`, max `90`).
- `adults` (min `1`), `children` (min `0`).
- `specialRequests`, `adminNotes`.
- `pricePerNight` (`Number | null`), `isSamplePricing` (`Boolean`), `taxRate`, `taxAmount`, `totalAmount`.
- `paymentMethod` (`PAY_AT_RESORT | UPI_QR | NONE`), `paymentStatus` (`Pending | Submitted | Verified | Rejected | Refunded`).
- `upiTransactionReference` (sparse unique partial index for active/verified UPI refs), `paymentSubmittedAt`, `paymentVerifiedAt`, `paymentVerifiedBy`, `paymentRejectionReason`.
- `bookingStatus` (`Pending | Confirmed | Rejected | Cancelled | Checked In | Checked Out | Completed`, default `Pending`).
- `bookingMode` (`booking_request | live_inventory`, default `booking_request`).
- `idempotencyKey` (sparse unique per `{ userId, idempotencyKey }`).
- Indexes: `{ userId: 1, createdAt: -1 }`, `{ bookingStatus: 1, checkIn: 1 }`, `{ roomCategory: 1, checkIn: 1, checkOut: 1 }`, `{ paymentStatus: 1 }`.

### `roomBookingGuests` (`RoomBookingGuest`)
- `bookingId` (indexed ref `RoomBooking`), `fullName`, `guestType` (`adult | child`), `age` (optional), `notes`.

### `roomBookingStatusHistories` (`RoomBookingStatusHistory`)
- Append-only audit log: `bookingId` (indexed ref `RoomBooking`), `eventType`, `previousStatus`, `newStatus`, `previousPaymentStatus`, `newPaymentStatus`, `changedBy`, `changedByEmail`, `changedByRole`, `note`, `createdAt`.
- Index: `{ bookingId: 1, createdAt: -1 }`.
