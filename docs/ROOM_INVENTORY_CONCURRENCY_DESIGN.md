# Room Inventory Concurrency Design

## Strategy

1. **Deterministic Lock Ordering:** Multi-night stays sort `room_availability` rows by `id` before updating to prevent circular deadlocks between overlapping requests.
2. **Atomic Conditional Increment (Inside `$transaction`):**
   ```sql
   UPDATE room_availability
   SET reserved_rooms = reserved_rooms + $qty
   WHERE id = $rowId::uuid
     AND is_blocked = false
     AND (total_rooms - blocked_rooms - reserved_rooms) >= $qty
   ```
   Under PostgreSQL row-level locking, if two concurrent transactions compete for the last room, the loser sees `affected === 0` and immediately throws **`409 Conflict`** — rolling back the entire transaction cleanly.
3. **Single-Release Guard:** `updateAdminBookingStatus()` checks `alreadyReleased` before decrementing `reserved_rooms`, preventing double-decrements on idempotent `Cancelled → Cancelled` / `Rejected → Rejected` calls.
4. **Idempotency Keys:** Duplicate client submissions carrying the same `(userProfileId, idempotencyKey)` return the existing booking without re-incrementing inventory.

## Known Limitations

- Atomic reservation applies once management populates `room_availability` rows (currently empty in prototype mode).
- Overlapping multi-room **cross-customer** conflict prevention is enforced at the `room_availability` counter level once inventory exists; **same-customer** overlapping active bookings in the same category are already rejected (`409 Conflict`).
