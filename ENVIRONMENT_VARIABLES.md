# Environment Variables Reference

See `backend/.env.example`, `frontend/.env.example`, `admin/.env.example`, and `render.yaml`.

| Variable | App | Required | Notes |
|---|---|---|---|
| `MONGODB_URI` | backend | Yes | MongoDB Atlas connection string (never commit) |
| `MONGODB_DB_NAME` | backend | No | Defaults to `utopia-resort-prototype` in prototype mode |
| `JWT_SECRET` | backend | Yes | Min 24 chars in production (32+ recommended) |
| `PROTOTYPE_MODE` | backend | No | Defaults to `true`; explicit `'false'` enables live mode |
| `ALLOWED_ORIGINS` | backend | Yes (prod) | Comma-separated Vercel origins |
| `ADMIN_USERNAME` | backend | Recommended | Set to `namami` |
| `ADMIN_PASSWORD_HASH` | backend | Recommended | Bcrypt hash (cost 12); never commit plaintext password |
| `RESEND_API_KEY` | backend | For live email | Transactional OTP + booking/order notifications |
| `RESEND_FROM_EMAIL` | backend | For live email | Verified Resend sender |
| `OTP_EXPIRY_MINUTES` | backend | No | Default `5` |
| `OTP_MAX_ATTEMPTS` | backend | No | Default `5` |
| `OTP_RESEND_COOLDOWN_SECONDS` | backend | No | Default `60` |
| `DELIVERY_CHARGE_INR` | backend | No | Default `50` |
| `TAX_RATE_PERCENT` | backend | No | Default `0` |
| `VITE_API_URL` | frontend, admin | Yes (prod) | Render backend base URL |
