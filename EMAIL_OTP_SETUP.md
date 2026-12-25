# Email OTP Setup (Resend)

## Environment Variables
```env
RESEND_API_KEY=<set in Render Dashboard, never commit>
RESEND_FROM_EMAIL=THE UTOPIA RESORT <verified-sender@yourdomain.com>
OTP_EXPIRY_MINUTES=5
OTP_MAX_ATTEMPTS=5
OTP_RESEND_COOLDOWN_SECONDS=60
```

## Implemented Security Controls
- 6-digit CSPRNG OTP (`crypto.randomInt(100000, 1000000)`).
- Keyed HMAC-SHA256 hash stored in `otpChallenges` (never raw OTP).
- Constant-time comparison (`crypto.timingSafeEqual`).
- Single-use atomic `findOneAndUpdate` consumption.
- 5-minute expiry, max 5 failed attempts, 60-second resend cooldown.
- Rate limits by IP (`otpRequestIpLimiter`), email (`otpRequestEmailLimiter`), and verification (`otpVerifyLimiter`).
- Generic responses prevent email enumeration.
- Admin accounts are never authenticated or downgraded via Email OTP.
- In `PROTOTYPE_MODE=true`, live Resend delivery is skipped and mock delivery is kept strictly in memory (never logged, never returned publicly).

## Owner Action Required for Live Delivery
1. Verify sending domain in Resend Dashboard.
2. Set `RESEND_API_KEY` and verified `RESEND_FROM_EMAIL` in Render.
3. Set `PROTOTYPE_MODE=false` only after resort management approval.
