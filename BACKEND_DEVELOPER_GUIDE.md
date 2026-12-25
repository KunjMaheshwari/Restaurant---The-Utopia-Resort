# Backend Developer Guide — The Utopia Resort & Restaurant

## Commands (`backend/`)
- `npm start` — start production server (`node server.js`).
- `npm run server` — start dev server with nodemon.
- `npm test` — run Vitest suite against isolated `mongodb-memory-server`.
- `npm run seed:admin` — provision admin from `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH` (preferred) or legacy `ADMIN_EMAIL` + `ADMIN_PASSWORD`.
- `npm run seed:demo` — idempotent prototype demo seed.

## Key Paths
- `app.js` — Express setup, Helmet, CORS, sanitization, `/api/health`, `/api/ready`, `/api/docs.json`, route mounts.
- `server.js` — env validation, MongoDB connect with retries, `provisionEnvAdmin()`, graceful shutdown.
- `src/modules/roomBookings/` — Room Booking models, validation, service, controller, routes.
- `src/utils/csv.js` — RFC-4180 CSV serializer with spreadsheet formula-injection neutralization.
- `src/utils/reference.js` — `UTP-RM-YYYYMMDD-XXXXXX` and `UTP-FD-YYYYMMDD-XXXXXX` generators.
- `src/utils/adminProvision.js` — idempotent startup provisioning using bcrypt hash only.
- `services/notificationService.js` — unified Resend-first non-blocking notification dispatcher with retry and event deduplication.

## Conventions
- Keep business logic in `services/` or `src/modules/*/*.service.js`, outside route handlers.
- Always use `parsePagination` + `buildPaginationMeta` on admin listings.
- Never log OTPs, OTP hashes, tokens, API keys, or passwords (`utils/logger.js`).
- Never mark UPI payments verified or room bookings confirmed automatically on customer submission.
