# Room Booking Test Matrix

| Scenario | Layer | Result | Evidence |
|---|---|---|---|
| Invalid check-in date (past) rejected | Backend + Frontend | **Pass** | `room-booking-reliability.test.js`, `stayPage.test.jsx` |
| Check-out before/equal check-in rejected | Backend + Frontend | **Pass** | `room-booking-reliability.test.js`, `stayPage.test.jsx` |
| Invalid occupancy (`adults: 0`) rejected | Backend | **Pass** | `room-booking-reliability.test.js` |
| Valid booking input computes exact `nights` | Backend | **Pass** | `room-booking-reliability.test.js` |
| Lifecycle transition enforcement (`Cancelled → Confirmed`, `Completed → Cancelled` rejected) | Backend | **Pass** | `room-booking-reliability.test.js` |
| Duplicate submission (`idempotencyKey`) returns existing booking | Backend | **Pass** | `room-booking-reliability.test.js` |
| Admin double-release guard (`Cancelled → Cancelled` skips decrement) | Backend | **Pass** | `room-booking-reliability.test.js` |
| Active booking cancellation releases live inventory once | Backend | **Pass** | `room-booking-reliability.test.js` |
| Customer ownership isolation (`403 Forbidden` for non-owner read/cancel) | Backend | **Pass** | `room-booking-reliability.test.js` |
| Concurrent overbooking rejected when atomic `UPDATE` affects `0` rows | Backend | **Pass** | `room-booking-reliability.test.js` |
| Unauthorized admin route access blocked (`401`/`403`) | Backend | **Pass** | `supabase-auth-and-migration.test.js` |
| Double-click submit guard & Pending Confirmation receipt | Frontend | **Pass** | `frontend/src/tests/stayPage.test.jsx` |
