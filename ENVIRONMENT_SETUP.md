# ENVIRONMENT SETUP — THE UTOPIA RESORT & RESTAURANT

## Prerequisites
- Node.js 20+ and npm 10+
- MongoDB Atlas URI or local MongoDB instance

---

## 1. Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in values:

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (default `4000`) |
| `NODE_ENV` | No | `development` or `production` |
| `MONGODB_URI` | **Yes** | MongoDB connection string |
| `JWT_SECRET` | **Yes** | 32+ character random signing secret |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`) |
| `ALLOWED_ORIGINS` | Prod | Comma-separated allowed CORS origins |
| `FRONTEND_URL` | Prod | Public customer app URL for Stripe redirects |
| `STRIPE_SECRET_KEY` | Optional | Stripe secret key (`sk_test_...` / `sk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe webhook signing secret (`whsec_...`) |
| `DELIVERY_CHARGE_INR` | No | Delivery fee in INR (default `50`) |

Run locally:
```bash
cd backend && npm install && npm run server
```

---

## 2. Customer Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:4000
```
Run locally:
```bash
cd frontend && npm install && npm run dev
```

---

## 3. Admin Console (`admin/.env`)
Copy `admin/.env.example` to `admin/.env`:
```env
VITE_API_URL=http://localhost:4000
```
Run locally:
```bash
cd admin && npm install && npm run dev
```

---

## 4. Running Automated Tests
```bash
cd backend && npm test
cd frontend && npm test
cd admin && npm test
```
