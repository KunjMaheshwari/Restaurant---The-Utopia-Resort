# DATABASE DESIGN — THE UTOPIA RESORT SANCHI

MongoDB (Mongoose 8) collections, schema constraints, indexes, and non-destructive migration guarantees.

| Collection | Model File | Key Fields | Indexes | Lifecycle |
| --- | --- | --- | --- | --- |
| `users` | `backend/models/userModel.js` | `name`, `email` (unique, lowercase), `password` (bcrypt 12 rounds), `role` (`customer` \| `admin`), `cartData`, timestamps | `email` (unique) | Preserves existing accounts; defaults `role` to `customer` |
| `foods` | `backend/models/foodModel.js` | `name`, `description`, `price`, `image`, `category`, `available` (default `true`), `featured` (default `false`), timestamps | `{ category: 1, available: 1 }`, text index on `name` + `description` | Soft availability toggle preserves order history references |
| `orders` | `backend/models/orderModel.js` | `userId`, `items`, `amount` (server-computed), `deliveryCharge`, `address`, `status`, `date` (`Date.now`), `payment`, `paymentMethod` (`COD` \| `Stripe`), `paymentStatus`, `stripeSessionId`, `idempotencyKey`, timestamps | `{ userId: 1, date: -1 }`, `{ userId: 1, idempotencyKey: 1 }` (unique, sparse), `status`, `date` | Cancelled payments preserved for audit trail instead of hard delete |
| `reservations` | `backend/models/reservationModel.js` | `name`, `phone`, `email`, `date`, `time`, `guests` (1–30), `specialRequests`, `status` (`pending` \| `confirmed` \| `cancelled`), timestamps | `status`, `createdAt: -1` | Always created as `pending`; confirmed only by admin |
| `eventinquiries` | `backend/models/eventInquiryModel.js` | `name`, `email`, `phone`, `eventType`, `eventDate`, `guestCount`, `requirements`, `status` (`new` \| `contacted` \| `confirmed` \| `archived`), timestamps | `status`, `createdAt: -1` | Covers weddings, banquets, conferences, and contact inquiries |
| `stayinquiries` | `backend/models/stayInquiryModel.js` | `guestName`, `email`, `phone`, `roomCategory` (5 official enum values), `checkIn`, `checkOut`, `adults`, `children`, `specialRequests`, `status` (`pending` \| `contacted` \| `confirmed` \| `cancelled`), timestamps | `status`, `createdAt: -1` | Clearly separated from live ResAvenue inventory bookings |
| `galleries` | `backend/models/galleryModel.js` | `title`, `category`, `imageUrl`, `description`, `sortOrder`, `published`, timestamps | `category`, `published` | Admin-curated media catalog |
