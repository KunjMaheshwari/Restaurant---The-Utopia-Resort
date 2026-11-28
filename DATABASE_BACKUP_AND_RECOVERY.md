# DATABASE BACKUP & RECOVERY — THE UTOPIA RESORT

## 1. Production MongoDB Hardening
- **Dedicated Production Database**: Isolate production data from development/staging clusters.
- **Connection Resilience**: `backend/config/db.js` implements 5-attempt startup retry with backoff, `maxPoolSize: 20`, and connection lifecycle logging.
- **Graceful Shutdown**: `backend/server.js` traps `SIGTERM` / `SIGINT`, drains active HTTP requests, and cleanly closes MongoDB connections.
- **Zero Destructive Migrations**: All schemas preserve existing user, food, and order records.

## 2. Backup Strategy (MongoDB Atlas)
1. Enable **Continuous Cloud Backup** (or Daily Snapshots with 7-day retention + Weekly with 4-week retention) in MongoDB Atlas.
2. Restrict **Network Access** IP allowlist to Render outbound IPs (avoid `0.0.0.0/0` where static egress is available) and enforce TLS.
3. Take a manual snapshot before any schema or bulk data maintenance:
   ```bash
   mongodump --uri="$MONGODB_URI" --archive=utopia-backup-$(date +%F).gz --gzip
   ```

## 3. Recovery Procedure
1. Restore into a staging database first to verify integrity:
   ```bash
   mongorestore --uri="$STAGING_MONGODB_URI" --archive=utopia-backup-YYYY-MM-DD.gz --gzip
   ```
2. Validate collection counts (`users`, `foods`, `orders`, `reservations`, `eventinquiries`, `stayinquiries`) and verify `/api/health`.
3. Only after verification, promote or restore to production.
