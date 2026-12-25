# Maintenance Guide — The Utopia Resort & Restaurant

## Routine Operations
- **Monitor Health**: Check `GET /api/health` and `GET /api/ready`.
- **Rotate Admin Password**: Generate new bcrypt hash locally, update `ADMIN_PASSWORD_HASH` on Render, redeploy (auto-revokes prior sessions via `tokenVersion`).
- **Configure Room Inventory**: Use `PUT /api/room-bookings/admin/availability` once resort management supplies verified room counts.
- **Database Cleanup**: Expired `otpChallenges` and `revokedTokens` are purged automatically via MongoDB TTL indexes.
- **Backups**: Enable continuous/daily MongoDB Atlas snapshots and test restores quarterly (see `BACKUP_AND_RECOVERY.md`).
- **Run Regression Suites**: `npm test` in `backend/`, `frontend/`, `admin/`; `npm run lint` and `npm run build` in `frontend/` and `admin/`.
- **Dependency Hygiene**: Review `npm audit` quarterly without forcing blind major upgrades before testing.
