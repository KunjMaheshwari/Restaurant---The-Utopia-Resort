# Email OTP Authentication — Architecture & Implementation

**Project**: The Utopia Resort & Restaurant  
**Provider**: Resend (Official Node.js SDK, backend-only)  
**Default Mode**: Prototype Mode (`PROTOTYPE_MODE=true`) — safe mock OTP delivery enabled; real emails are disabled until management approval and verified sender domain setup.

---

## 1. Architecture Overview

Email OTP authentication extends the existing Utopia Resort Express + MongoDB + JWT authentication architecture without replacing or weakening password login, refresh-token rotation, JWT revocation (`revokedTokenModel` + `tokenVersion`), or Admin RBAC.

### Key Components
- **`backend/models/otpChallengeModel.js`**: Dedicated MongoDB collection (`otpchallenges`) keeping ephemeral OTP challenge data completely separate from customer business records.
- **`backend/services/otpService.js`**: Cryptographically secure 6-digit OTP generation (`crypto.randomInt`), keyed HMAC-SHA256 hashing (`hashOtp`), constant-time verification (`crypto.timingSafeEqual`), email normalization, and display-name derivation.
- **`backend/services/emailService.js`**: Reusable Resend transactional email service with Utopia Resort branded HTML + plaintext OTP templates, Prototype Mode mock delivery store, zero OTP logging, and graceful failure handling.
- **`backend/controllers/userController.js` & `backend/routes/userRoute.js`**:
  - `POST /api/user/request-otp`
  - `POST /api/user/verify-otp`
  - `GET /api/user/profile`
  - `GET /api/user/orders`, `GET /api/user/orders/:id`
  - `GET /api/user/reservations`, `GET /api/user/stay-inquiries`, `GET /api/user/event-inquiries`, `GET /api/user/history`
- **`frontend/src/components/LoginPopup/LoginPopup.jsx`**: Adds an **Email OTP** tab alongside **Password** sign-in/registration with email input, Send OTP, 6-digit OTP input, Verify OTP, live 60-second resend countdown, loading/error states, and post-login cart + profile synchronization.
- **`frontend/src/Context/StoreContext.jsx` & `ProfilePage.jsx`**: Fetches and synchronizes `GET /api/user/profile` upon login, persists `refreshToken` for revocation on logout, and displays email verification badge, phone, account status, and member-since date.

---

## 2. MongoDB Data Model (`otpChallengeModel`)

| Field | Type | Purpose |
| --- | --- | --- |
| `email` | `String` (normalized lowercase) | Target customer email |
| `otpHash` | `String` (HMAC-SHA256 hex) | Keyed hash of `${email}:${otp}` — plaintext OTP is never stored |
| `expiresAt` | `Date` | 5-minute expiry (`OTP_EXPIRY_MINUTES`) with MongoDB TTL index (`expireAfterSeconds: 0`) |
| `attempts` | `Number` | Incorrect verification attempt counter (max 5 via `OTP_MAX_ATTEMPTS`) |
| `maxAttempts` | `Number` | Snapshot of attempt limit for this challenge |
| `consumedAt` | `Date \| null` | Atomically set on successful single-use verification |
| `invalidatedAt` | `Date \| null` | Set on expiry, max-attempt lockout, or superseding OTP request |
| `requestIp` | `String` | Requesting client IP for auditability |
| `createdAt` | `Date` | Used to enforce the 60-second resend cooldown |

### Indexes
- `{ expiresAt: 1 }` with `{ expireAfterSeconds: 0 }` (automatic TTL cleanup)
- `{ email: 1, createdAt: -1 }` (fast cooldown lookup)
- Partial unique index `uniq_active_otp_per_email` on `{ email: 1 }` where `{ consumedAt: null, invalidatedAt: null }` (prevents multiple active OTP challenges per email)

---

## 3. Existing Account Compatibility

- Accounts are matched strictly by normalized lowercase `email`.
- Existing customer accounts retain their exact MongoDB `_id`, `name`, `phone`, `address`, `cartData`, password hash, and all historical orders, reservations, stay inquiries, and event inquiries.
- Existing password login remains fully operational (`authProvider` upgrades from `'password'` to `'hybrid'` on first successful OTP sign-in).
- `emailVerified` is only set to `true` after successful OTP verification.
- Existing `role: 'admin'` accounts are **never** downgraded, **never** receive customer/admin JWTs via Email OTP, and return the same generic `200` on `request-otp` to prevent account enumeration.

---

## 4. Prototype Mode & Local Development OTP Retrieval

- When `PROTOTYPE_MODE=true` (the default), `sendOtpEmail` **never** contacts live Resend; it records the OTP in an in-memory mock store and never logs the OTP or returns it in `POST /api/user/request-otp`.
- For local development and automated E2E testing only, setting `ENABLE_LOCAL_DEV_OTP_RETRIEVAL=true` in a non-production environment (`NODE_ENV !== 'production' && PROTOTYPE_MODE=true`) enables `GET /api/user/dev/last-otp?email=<email>`. In production (`NODE_ENV=production`), this endpoint always returns `404`.
