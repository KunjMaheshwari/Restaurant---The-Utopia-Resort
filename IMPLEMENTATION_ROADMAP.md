# Implementation Roadmap — The Utopia Resort & Restaurant

Each phase follows **CHANGE → REVIEW → TEST → COMMIT → PUSH → VERIFY**.

| Phase | Scope | Status |
|---|---|---|
| Phase 1 | Complete codebase audit & 5 design/audit documents | In Progress |
| Phase 2 | Logger redaction, `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH` provisioning, admin lockout, `/api/ready`, Resend unified notifications, CSV utility | Pending |
| Phase 3 | Room Bookings backend module (`Room`, `RoomAvailability`, `RoomBooking`, `RoomBookingGuest`, `RoomBookingStatusHistory`, routes, atomic checks, CSV, stats) | Pending |
| Phase 4 | Food Orders upgrade (`orderReference`, `discount`, `specialInstructions`, `adminNotes`, canonical statuses, CSV export, revenue accounting fix) | Pending |
| Phase 5 | Customer Frontend (`StayPage` Room Booking workflow w/ OTP gate, `ProfilePage` room booking tracker, `PlaceOrder`/`MyOrders` references) | Pending |
| Phase 6 | Admin Dashboard (Username login, dedicated `Room Bookings` page, upgraded `Food Orders` page w/ KPIs & CSV, unified `Dashboard` metrics) | Pending |
| Phase 7 | Comprehensive Testing (5 independent synthetic customer datasets, conflict/OTP/security/revenue/CSV tests, frontend & admin unit tests, production builds) | Pending |
| Phase 8 | Documentation update, env/Render config updates, incremental commits & pushes to `origin/master` | Pending |
