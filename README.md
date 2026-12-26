# The Utopia Resort & Restaurant — Full-Stack Hospitality Platform

Full-stack web platform for **The Utopia Resort & Pure Vegetarian Restaurant** (Sanchi, Madhya Pradesh), featuring an editorial customer experience, online pure-vegetarian dining & ordering (Cash on Delivery + Direct UPI QR with UTR verification), Supabase Email OTP authentication (8-digit OTP via Brevo Custom SMTP), Brevo transactional notifications, table reservations, room stay inquiries, wedding/banquet inquiries, concierge contact desk, and a role-protected Operations Admin Console.

> **Prototype Mode Notice:** By default, the platform runs in **Prototype / Demonstration Mode** (`PROTOTYPE_MODE=true`), displaying sample tariffs, contact placeholders, and simulated email/payment flows for resort management review without triggering real external charges or live guest communications.

---

## Live Deployments

- **Customer Website (Vercel):** https://the-utopia-resort-restaurant.vercel.app/
- **Admin Operations Console (Vercel):** https://admin-restaurant-the-utopia-resort.vercel.app/
- **Backend API Blueprint (Render):** Configured via [`render.yaml`](./render.yaml)

---

## Architecture & Tech Stack

| Layer | Directory | Technologies | Default Local URL |
|---|---|---|---|
| **Backend API** | `backend/` | Node.js (`>=20`), Express 4, Supabase PostgreSQL + Prisma, Supabase Auth (8-digit Email OTP), Brevo Transactional Email API, Helmet, Express Rate Limit, Vitest + Supertest | `http://localhost:4000` |
| **Customer Website** | `frontend/` | React 18, Vite 5, React Router 6, Motion, Axios, Lucide Icons, React Toastify, Mobile-First `Manrope` Design System, Vitest + Playwright | `http://localhost:5173` |
| **Admin Console** | `admin/` | React 18, Vite 5, React Router 6, Axios, Role-Based Access Control (RBAC), Responsive Mobile Drawer & Card Tables, Vitest | `http://localhost:5174` |

---

## 1. Prerequisites

Ensure the following tools and services are installed and configured **before** running the project:

1. **Node.js `>= 20.0.0` (LTS recommended, e.g. `v20.18.0`)** and **npm `>= 10.0.0`**
   ```bash
   node -v   # Must output v20.x.x or higher
   npm -v
   ```
2. **MongoDB Instance (`>= 6.0`)** — choose one:
   - **MongoDB Atlas (Recommended):** Create a free M0 cluster at https://www.mongodb.com/atlas, create a database user, allowlist your IP (`0.0.0.0/0` for dev/cloud testing or your current IP), and copy the `mongodb+srv://...` connection URI.
   - **Local MongoDB Community Server:** Running locally on `mongodb://127.0.0.1:27017/utopia-resort`.
3. **Git** — to clone and manage the repository.
4. *(Optional)* **Brevo Account** (https://www.brevo.com) — use a **Brevo API Key** in the backend (`BREVO_API_KEY`) for live transactional notifications when `PROTOTYPE_MODE=false`, and a separate **Brevo SMTP Key** in **Supabase Dashboard → Authentication → SMTP Settings** for 8-digit Email OTP delivery. When `PROTOTYPE_MODE=true`, backend transactional notifications run in safe `prototype-preview` mode without sending live emails.
5. *(Optional)* **Playwright Chromium** — only required if running browser E2E tests (`npx playwright install chromium` inside `frontend/`).

---

## 2. Pre-Run Setup (Step-by-Step)

### Step 1: Clone the Repository

```bash
git clone https://github.com/KunjMaheshwari/Restaurant---The-Utopia-Resort.git
cd Restaurant---The-Utopia-Resort
```

### Step 2: Install Dependencies Across All Three Applications

Install Node packages in `backend/`, `frontend/`, and `admin/`:

```bash
# 1. Backend API dependencies
cd backend && npm install

# 2. Customer Frontend dependencies
cd ../frontend && npm install

# 3. Admin Console dependencies
cd ../admin && npm install

# Return to repository root
cd ..
```

### Step 3: Configure Environment Variables

Each application includes an `.env.example` template. Copy them to `.env` files and fill in your local values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp admin/.env.example admin/.env
```

#### A. Backend Configuration (`backend/.env`)

Open `backend/.env` and set at minimum `MONGODB_URI` and `JWT_SECRET`:

```env
PORT=4000
NODE_ENV=development
PROTOTYPE_MODE=true

# REQUIRED: Your MongoDB Atlas or local MongoDB connection string
MONGODB_URI=mongodb://127.0.0.1:27017/utopia-resort

# REQUIRED: Minimum 24+ characters (32+ random characters recommended)
JWT_SECRET=replace-with-a-strong-32-plus-character-random-secret

JWT_EXPIRES_IN=7d
JWT_REFRESH_DAYS=30
PASSWORD_RESET_MINUTES=15

# Local CORS Origins (Customer on 5173, Admin on 5174)
FRONTEND_URL=http://localhost:5173
ADMIN_URL=http://localhost:5174
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174

# Pricing Configuration
DELIVERY_CHARGE_INR=50
TAX_RATE_PERCENT=0

# Optional: Brevo Transactional Email (backend-only; preview-only when PROTOTYPE_MODE=true)
EMAIL_PROVIDER=brevo
BREVO_API_KEY=
BREVO_SENDER_NAME=The Utopia Resort
BREVO_SENDER_EMAIL=
ADMIN_NOTIFICATION_EMAIL=concierge-demo@theutopiaresort.example.com

# Optional: Credentials used by `npm run seed:admin`
ADMIN_NAME="Utopia Resort Admin"
ADMIN_EMAIL=admin@theutopiaresort.example.com
ADMIN_PASSWORD=ChangeMe#2026
```

#### B. Customer Frontend Configuration (`frontend/.env`)

```env
VITE_PROTOTYPE_MODE=true
VITE_API_URL=http://localhost:4000
```

#### C. Admin Console Configuration (`admin/.env`)

```env
VITE_PROTOTYPE_MODE=true
VITE_API_URL=http://localhost:4000
```

> **UPI QR Asset Note (Optional):** In Prototype Mode or when no QR image is present, checkout displays a clearly labeled demo QR placeholder. Once resort management provides the verified merchant QR image, place it at `frontend/public/assets/upi/utopia-upi-qr.png`.

### Step 4: Seed Sample Menu & Administrator Account

With MongoDB running and `backend/.env` configured, seed the database from `backend/`:

```bash
cd backend

# Option A (Recommended for full demo): Seeds demo admin + pure-veg menu + sample prototype inquiries/orders
npm run seed:demo

# Option B: Create or promote a specific administrator from ADMIN_EMAIL & ADMIN_PASSWORD in backend/.env
npm run seed:admin
```

---

## 3. How to Start the Application

Open **three terminal tabs/windows** from the project root and start each service:

### Terminal 1 — Start the Backend API (`Port 4000`)

```bash
cd backend
npm run server     # Starts Express with nodemon hot-reload (or `npm start` for standard node)
```

Verify the API and database connection are healthy:
```bash
curl http://localhost:4000/api/health
# Expected: {"success":true,"status":"ok","database":"connected","prototypeMode":true,...}
```

### Terminal 2 — Start the Customer Website (`Port 5173`)

```bash
cd frontend
npm run dev -- --port 5173
```

Open **http://localhost:5173** in your browser.

### Terminal 3 — Start the Admin Console (`Port 5174`)

```bash
cd admin
npm run dev -- --port 5174
```

Open **http://localhost:5174** in your browser and sign in with the administrator credentials configured in `backend/.env` (or output by `npm run seed:demo`).

---

## 4. Running Tests, Linting & Production Builds

### Unit & Integration Tests

```bash
# Backend API, Auth, OTP, UPI QR, Reservations & Reliability Suite (63 tests, uses in-memory MongoDB)
cd backend && npm test

# Customer Frontend Component & Flow Suite (8 tests) + ESLint
cd frontend && npm run lint && npm test

# Admin Console RBAC, Dashboard, UPI Verification & Directory Suite (6 tests) + ESLint
cd admin && npm run lint && npm test
```

### Production Bundles

```bash
cd frontend && npm run build   # Outputs optimized bundle to frontend/dist/
cd admin && npm run build      # Outputs optimized bundle to admin/dist/
```

### End-to-End & 9-Viewport Responsive Playwright Tests

`frontend/e2e/` contains full browser workflows (`utopia.spec.js`) and a 9-viewport mobile/tablet/desktop responsive & typography audit (`zz-responsive.spec.js`). Ensure the backend (`4001`), customer preview (`4173`), and admin preview (`4174`) servers are running, then execute in headless mode:

```bash
cd frontend
npx playwright install chromium   # First-time browser setup
npx playwright test               # Runs in headless mode
```

---

## 5. Project Structure

```text
Restaurant---The-Utopia-Resort/
├── backend/                  # Express + MongoDB REST API
│   ├── config/               # DB connection, env validation, prototype mode flags
│   ├── controllers/          # Auth/OTP, food, cart, orders/UPI, reservations, stays, events, contacts, admin
│   ├── middleware/           # JWT auth, RBAC admin guard, rate limiters, error handler
│   ├── models/               # Mongoose schemas (User, Food, Order, Reservation, StayInquiry, EventInquiry, Contact)
│   ├── routes/               # Express route definitions (/api/*)
│   ├── scripts/              # seedAdmin.js, seedPrototypeDemo.js, seedFiveRecordTestSuite.js
│   ├── services/             # Order pricing, Brevo email provider & notification dispatcher
│   └── tests/                # Vitest + Supertest integration & reliability suites
├── frontend/                 # Customer React + Vite application
│   ├── public/assets/        # Resort, room, dining, wedding photography & UPI QR directory
│   ├── src/components/       # Navbar, Header, StayBookingBar, FoodDisplay, LoginPopup, UpiQrPanel, UI system
│   ├── src/pages/            # Home, Stay, Dining, Experiences, Weddings, Gallery, Contact, Cart, PlaceOrder, Profile, MyOrders
│   ├── src/styles/           # Unified Manrope design tokens (tokens.css) & mobile-first form system (forms.css)
│   └── e2e/                  # Headless Playwright E2E & 9-viewport responsive QA specs
├── admin/                    # Operations Admin Console (React + Vite)
│   ├── public/assets/food/   # Menu catalog thumbnails
│   └── src/pages/            # Dashboard, Orders, Payments (UPI), List, Add, Reservations, Stays, Events, Contacts, Customers
└── render.yaml               # Render Blueprint for backend production deployment
```

---

## 6. Troubleshooting

- **`Missing required environment variables: MONGODB_URI, JWT_SECRET` on Backend Start:**  
  Confirm `backend/.env` exists, `MONGODB_URI` is non-empty, and `JWT_SECRET` is at least 24 characters long in production.
- **CORS Error in Browser Console:**  
  Ensure `FRONTEND_URL`, `ADMIN_URL`, and `ALLOWED_ORIGINS` in `backend/.env` match the exact ports Vite is using (default `http://localhost:5173` and `http://localhost:5174`, with no trailing slashes).
- **MongoDB Atlas Timeout (`MongooseServerSelectionError`):**  
  Verify your current IP address is allowlisted under **Network Access** in MongoDB Atlas and database credentials in `MONGODB_URI` are URL-encoded if they contain special characters.
- **Admin Login Says "Access Denied":**  
  Regular customer accounts are blocked from the Admin Console by RBAC. Run `cd backend && npm run seed:admin` (with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set in `backend/.env`) to create or promote an `admin` user.

---

## 7. Additional Documentation

- [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) — Full reference of backend, frontend, and admin environment variables
- [PROTOTYPE_MODE_DOCUMENTATION.md](./PROTOTYPE_MODE_DOCUMENTATION.md) & [PROTOTYPE_TO_PRODUCTION_MIGRATION.md](./PROTOTYPE_TO_PRODUCTION_MIGRATION.md) — Switching safely from prototype review to live resort operations
- [PRODUCTION_DEPLOYMENT_GUIDE.md](./PRODUCTION_DEPLOYMENT_GUIDE.md) — Vercel & Render deployment guide
- [RESPONSIVE_DESIGN_AUDIT.md](./RESPONSIVE_DESIGN_AUDIT.md), [TYPOGRAPHY_STANDARDIZATION_REPORT.md](./TYPOGRAPHY_STANDARDIZATION_REPORT.md), & [FORM_AND_INPUT_AUDIT.md](./FORM_AND_INPUT_AUDIT.md) — UI/UX & mobile responsiveness documentation
