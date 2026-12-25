# Admin Access Guide — The Utopia Resort & Restaurant

## Secure Credential Provisioning
Administrator credentials are **never hardcoded** in source code, frontend bundles, or committed configs.

The requested admin username (`namami`) is provisioned via protected environment variables on Render:
- `ADMIN_USERNAME=namami`
- `ADMIN_PASSWORD_HASH=<bcrypt hash generated offline>`

### Generate the bcrypt hash locally (never commit the password or hash)
```bash
cd backend
node -e "import('bcrypt').then(b => b.default.hash(process.argv[1], 12).then(console.log))" "<YOUR_PASSWORD>"
```
Paste the resulting `$2b$12$...` string into Render → `utopia-resort-api` → **Environment** → `ADMIN_PASSWORD_HASH` and trigger a redeploy. On startup, `provisionEnvAdmin()` creates or updates the admin account idempotently.

## Login & Protection
- Admin Console (`https://admin-restaurant-the-utopia-resort.vercel.app/`) accepts **Username or Email**.
- Endpoint: `POST /api/user/admin/login`.
- `username` and `password` are **never** returned in any API response.
- Protection: bcrypt hashing, IP rate limiting (`authLimiter`), account lockout (5 consecutive failed attempts → 15-minute lock), JWT `jti` revocation on logout, `tokenVersion` bump on password hash rotation / logout-all, and structured audit logs.
- Email OTP cannot authenticate or convert admin accounts.
- Public admin registration is disabled.

## Password Rotation
1. Generate a new bcrypt hash locally using the command above.
2. Replace `ADMIN_PASSWORD_HASH` in Render Environment variables and redeploy.
3. `provisionEnvAdmin()` updates the hash, clears lockouts, and increments `tokenVersion` to invalidate all prior admin sessions.
