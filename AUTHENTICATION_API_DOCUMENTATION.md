# Authentication & Customer Data API Documentation

Base URL: `<BACKEND_URL>/api/user`

---

## 1. Public Email OTP Endpoints

### `POST /api/user/request-otp`
Requests a 6-digit Email OTP for customer sign-in or passwordless registration.

- **Rate Limits**: 10 requests / 15 min per IP; 5 requests / 15 min per normalized email; 60-second resend cooldown per email.
- **Request Body**:
  ```json
  { "email": "customer@example.com" }
  ```
- **Responses**:
  - `200 OK` (generic anti-enumeration response — never reveals whether the account exists or is an admin):
    ```json
    {
      "success": true,
      "prototypeMode": true,
      "expiresInMinutes": 5,
      "cooldownSeconds": 60,
      "message": "If this email is eligible, a 6-digit verification code has been sent. Please check your inbox."
    }
    ```
  - `400 Bad Request`: Invalid email format.
  - `429 Too Many Requests`: Resend cooldown active (`retryAfterSeconds`) or rate limit exceeded.
  - `503 Service Unavailable`: Resend delivery failed in live mode.

---

### `POST /api/user/verify-otp`
Verifies the 6-digit OTP, atomically consumes it, marks `emailVerified: true`, creates a customer account if none exists (preserving existing customer accounts and blocking admin accounts), and issues JWT access + refresh tokens.

- **Rate Limits**: 15 attempts / 15 min per IP+email; max 5 incorrect attempts per challenge.
- **Request Body**:
  ```json
  {
    "email": "customer@example.com",
    "otp": "123456"
  }
  ```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "isNewUser": false,
      "token": "<jwt-access-token>",
      "refreshToken": "<opaque-refresh-token>",
      "user": {
        "id": "...",
        "customerId": "...",
        "name": "Guest Name",
        "email": "customer@example.com",
        "phone": "",
        "role": "customer",
        "isActive": true,
        "status": "active",
        "emailVerified": true,
        "createdAt": "2026-11-29T00:00:00.000Z",
        "lastLoginAt": "2026-11-29T01:00:00.000Z"
      }
    }
    ```
  - `400 Bad Request`: Invalid format, expired OTP, already-used OTP, or wrong OTP (`attemptsRemaining`).
  - `403 Forbidden`: Deactivated account or administrator account attempted OTP sign-in.
  - `429 Too Many Requests`: Maximum 5 incorrect attempts reached or rate limit exceeded.

---

## 2. Existing Password & Session Endpoints (Preserved)
- `POST /api/user/register` — Password customer registration.
- `POST /api/user/login` — Password login.
- `POST /api/user/admin/login` — Admin-only login (RBAC).
- `POST /api/user/refresh` — Atomic refresh-token rotation.
- `POST /api/user/logout` — Revokes active JWT `jti` and optional `refreshToken`.
- `POST /api/user/logout-all` — Increments `tokenVersion` and clears all refresh tokens.
- `POST /api/user/forgot-password`, `POST /api/user/reset-password`, `POST /api/user/verify-email`.

---

## 3. Authenticated Customer Profile & Data Endpoints

All endpoints below require `Authorization: Bearer <token>` (or `token` header) validated by `authMiddleware`. Records are **strictly queried by `req.user.id`** (the authenticated customer's MongoDB ID); client-supplied `userId` parameters are never trusted.

| Endpoint | Description |
| --- | --- |
| `GET /api/user/profile` | Returns logged-in customer profile (`customerId`, `name`, `email`, `emailVerified`, `phone`, `createdAt`, `status`, `isActive`). |
| `GET /api/user/me` | Backward-compatible alias returning `{ success: true, user }`. |
| `PATCH /api/user/me` | Updates authenticated customer's `name`, `phone`, and `address`. |
| `GET /api/user/orders` | Returns authenticated customer's dining orders (latest 50). |
| `GET /api/user/orders/:id` | Returns a single dining order owned by the authenticated customer (`404` if owned by another customer). |
| `GET /api/user/reservations` | Returns authenticated customer's table reservations (latest 50). |
| `GET /api/user/stay-inquiries` | Returns authenticated customer's stay inquiries (latest 50). |
| `GET /api/user/event-inquiries` | Returns authenticated customer's wedding/event inquiries (latest 50). |
| `GET /api/user/history` | Unified endpoint returning `{ orders, reservations, stayInquiries, eventInquiries }` strictly scoped to `req.user.id`. |
