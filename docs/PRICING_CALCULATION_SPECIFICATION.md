# Pricing Calculation Specification — The Utopia Resort & Restaurant

## Authoritative Formula (Server & Client Parity)

1. `subtotal = sum(dbFoodItem.price * validatedQuantity)` (rounded to 2 decimals; client-submitted prices are discarded)
2. If `subtotal <= 0`: `deliveryFee = 0`, `taxAmount = 0`, `grandTotal = 0`
3. Otherwise:
   - `deliveryFee = DELIVERY_CHARGE_INR` (server env, default `50` in prototype mode; never negative)
   - `taxAmount = round2((subtotal * TAX_RATE_PERCENT) / 100)` (server env, `0`–`50`, default `0` in prototype mode)
   - `grandTotal = round2(subtotal + taxAmount + deliveryFee)`

## Validation Rules (Server-Enforced)

- Each item ID must be a valid UUID existing in `food_items`.
- `food_items.available` must be `true`.
- Quantity must be an integer `1..50` (merged duplicate item IDs capped at `50`).
- Empty carts are rejected (`400 Bad Request`).

## Revenue Recognition (Admin Accounting)

- `totalCollectedRevenue` = `Verified` COD + `Verified` UPI QR (+ `Verified` online payments if ever enabled).
- `Pending`, `Submitted`, `Rejected`, and `Cancelled` orders are **never** counted as collected revenue.
