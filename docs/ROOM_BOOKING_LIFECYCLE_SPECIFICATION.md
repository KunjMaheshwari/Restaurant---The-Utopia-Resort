# Room Booking Lifecycle Specification

## Valid Statuses & Allowed Transitions (`ALLOWED_BOOKING_TRANSITIONS`)

| Current Status | Allowed Next Statuses | Inventory Impact (`live_inventory`) |
|---|---|---|
| `Pending` | `Pending`, `Confirmed`, `Rejected`, `Cancelled` | Releases once on `Rejected` / `Cancelled` |
| `Confirmed` | `Confirmed`, `Checked In`, `Cancelled`, `Rejected` | Releases once on `Rejected` / `Cancelled` |
| `Checked In` | `Checked In`, `Checked Out`, `Completed` | Retained |
| `Checked Out` | `Checked Out`, `Completed` | Retained |
| `Rejected` | `Rejected` (terminal — **no double release**) | Already released |
| `Cancelled` | `Cancelled` (terminal — **no double release**) | Already released |
| `Completed` | `Completed` (terminal) | Retained |

## Modes

- **`booking_request` (current default):** Used when `room_availability` rows are not configured by management. All requests start as `Pending` (`Pending Confirmation`).
- **`live_inventory`:** Activated automatically only when management populates `room_availability` rows for the requested dates.

## Pricing

- Server computes `subtotal = livePricePerNight * nights * numberOfRooms`, `taxAmount = round2(subtotal * TAX_RATE_PERCENT / 100)`, `totalAmount = subtotal + taxAmount`.
- When `livePricePerNight` is unset/`null`, `isSamplePricing = true` and `totalAmount = 0.00` (sample tariffs are never billed).
