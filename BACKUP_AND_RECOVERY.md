# Backup and Recovery — The Utopia Resort & Restaurant

## MongoDB Atlas Backup Policy
- Keep automated Atlas daily snapshots enabled on `utopia-resort-prototype` (and future production cluster).
- Never drop collections or run destructive migrations against shared production databases.

## Manual Export & Restore (Non-Destructive)
```bash
# Export backup (use dedicated read-only backup URI)
mongodump --uri="$MONGODB_URI" --archive=utopia-backup-$(date +%Y%m%d).gz --gzip

# Restore to an isolated recovery database (NEVER overwrite live prod directly)
mongorestore --uri="$RECOVERY_MONGODB_URI" --archive=utopia-backup-YYYYMMDD.gz --gzip
```

## CSV Operational Exports
Admins can export filtered Room Bookings (`GET /api/room-bookings/admin/export`) and Food Orders (`GET /api/order/export`) directly from the Admin Console for offline reconciliation.

## Critical Collections to Verify After Recovery
- `users`, `orders`, `roomBookings`, `roomBookingGuests`, `roomBookingStatusHistories`, `roomAvailabilities`, `reservations`, `eventInquiries`, `stayInquiries`, `contacts`.
