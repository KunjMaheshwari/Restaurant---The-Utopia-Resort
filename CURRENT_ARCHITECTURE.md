# Current Architecture

This document describes the repository as it exists today. It is intentionally factual and does not describe the desired end state.

## Executive Summary

The project is a three-application restaurant ordering system:

- `frontend`: customer-facing React/Vite SPA.
- `admin`: admin React/Vite SPA.
- `backend`: Express API backed by MongoDB through Mongoose.

The current implementation is a working prototype. Customers can browse food, manage a cart, register/login with JWT, place Stripe or cash-on-delivery orders, and view order history. Admin users can add/remove food items, list all orders, and update order status.

The main architectural risks are unauthenticated admin operations, hard-coded secrets and URLs, client-trusted order pricing, Stripe payment verification based on client-controlled parameters, broad MongoDB schemas, and lack of test/CI coverage.

## Repository Layout

```text
.
├── admin
│   ├── src
│   │   ├── assets
│   │   ├── components
│   │   └── pages
│   ├── package.json
│   └── vite.config.js
├── backend
│   ├── config
│   ├── controllers
│   ├── middleware
│   ├── models
│   ├── routes
│   ├── package.json
│   └── server.js
└── frontend
    ├── src
    │   ├── Context
    │   ├── assets
    │   ├── components
    │   └── pages
    ├── package.json
    └── vite.config.js
```

## Applications

## Customer Frontend

Location: `frontend/`

Runtime stack:

- React 18
- Vite 5
- React Router
- Axios
- React Toastify
- React Context for shared state

Entry point:

- `frontend/src/main.jsx` renders `App` inside `BrowserRouter` and `StoreContextProvider`.

Routes:

| Route | Component | Purpose |
| --- | --- | --- |
| `/` | `Home` | Browse menu categories and food items. |
| `/cart` | `Cart` | Review cart and navigate to checkout. |
| `/order` | `PlaceOrder` | Collect delivery details and place orders. |
| `/myorders` | `MyOrders` | View authenticated user's orders. |
| `/verify` | `Verify` | Verify Stripe redirect result. |

Shared state lives in `frontend/src/Context/StoreContext.jsx`. It currently owns API base URL, food list, cart items, JWT token, cart actions, total calculation, currency, and delivery fee.

Current coupling:

- API base URL is hard-coded.
- JWT is persisted in `localStorage`.
- Cart and order API calls are made directly from React components/context.
- Cart total is calculated client-side.
- Checkout supports both COD and Stripe.

## Admin Frontend

Location: `admin/`

Runtime stack:

- React 18
- Vite 5
- React Router
- Axios
- React Toastify

Entry point:

- `admin/src/main.jsx` renders `App` inside `BrowserRouter`.

Routes:

| Route | Component | Purpose |
| --- | --- | --- |
| `/add` | `Add` | Upload image and create food item. |
| `/list` | `List` | View and remove food items. |
| `/orders` | `Orders` | View all orders and update order status. |

Current coupling:

- API base URL is exported from `admin/src/assets/assets.js`.
- Admin API calls are made directly in page components.
- There is no admin authentication or role validation.

## Backend API

Location: `backend/`

Runtime stack:

- Node.js
- Express 4
- MongoDB Atlas
- Mongoose 8
- JWT through `jsonwebtoken`
- Password hashing through `bcrypt`
- File upload through `multer`
- Stripe SDK
- CORS
- dotenv

Entry point:

- `backend/server.js`

Server setup:

- Creates Express app.
- Applies `express.json()`.
- Applies globally open `cors()`.
- Connects to MongoDB.
- Mounts user, food, cart, and order routers.
- Serves uploaded files from `/images`.
- Starts on `process.env.PORT || 4000`.

## Backend Layers

Current backend layering is route/controller/model:

- `routes/`: HTTP paths and route middleware.
- `controllers/`: request handling, database access, business logic, and payment provider calls.
- `models/`: Mongoose schemas.
- `middleware/`: JWT auth middleware.
- `config/`: database connection.

There is no service layer, repository layer, validation layer, centralized error handler, logger, or API versioning.

## API Surface

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/user/register` | None | Register customer and return JWT. |
| `POST` | `/api/user/login` | None | Login customer and return JWT. |
| `GET` | `/api/food/list` | None | List food items. |
| `POST` | `/api/food/add` | None | Add food item with image upload. |
| `POST` | `/api/food/remove` | None | Remove food item. |
| `POST` | `/api/cart/get` | Customer JWT | Get cart. |
| `POST` | `/api/cart/add` | Customer JWT | Increment cart item. |
| `POST` | `/api/cart/remove` | Customer JWT | Decrement cart item. |
| `GET` | `/api/order/list` | None | List all orders. |
| `POST` | `/api/order/userorders` | Customer JWT | List current user's orders. |
| `POST` | `/api/order/place` | Customer JWT | Create Stripe Checkout order. |
| `POST` | `/api/order/placecod` | Customer JWT | Create COD order. |
| `POST` | `/api/order/status` | None | Update order status. |
| `POST` | `/api/order/verify` | None | Mark Stripe order paid or delete it. |

## Authentication And Authorization

Customer auth:

- Users register/login with email and password.
- Passwords are hashed with bcrypt.
- Backend issues JWT with `{ id: user._id }`.
- Frontend stores token in `localStorage`.
- Protected customer routes expect a custom `token` request header.
- `authMiddleware` verifies the token and writes `req.body.userId`.

Admin auth:

- Not implemented.
- Admin pages and admin API operations are currently open if the API is reachable.

Key concerns:

- JWTs have no expiration.
- Tokens use non-standard header format.
- Trusted user identity is injected into `req.body`, which also contains client input.
- No role or permission model exists.

## Data Model

## User

File: `backend/models/userModel.js`

Fields:

- `name`: required string.
- `email`: required unique string.
- `password`: required string.
- `cartData`: flexible object mapping food IDs to quantities.

## Food

File: `backend/models/foodModel.js`

Fields:

- `name`: required string.
- `description`: required string.
- `price`: required number.
- `image`: required string filename.
- `category`: required string.

## Order

File: `backend/models/orderModel.js`

Fields:

- `userId`: required string.
- `items`: required flexible array.
- `amount`: required number.
- `address`: required flexible object.
- `status`: string, default `"Food Processing"`.
- `date`: date, default `Date.now()`.
- `payment`: boolean, default `false`.

Current model concerns:

- `order.userId` is a string instead of an ObjectId reference or external identity field with clear semantics.
- `order.items`, `order.address`, and `user.cartData` are weakly constrained.
- No timestamps on users or food.
- No status enums.
- No indexes for order history, admin order listing, or catalog filtering.

## Payment Flow

Current payment options:

- Stripe Checkout through `POST /api/order/place`.
- Cash on delivery through `POST /api/order/placecod`.

Stripe flow:

1. Customer submits order from `PlaceOrder`.
2. Backend saves order and clears cart.
3. Backend creates Stripe Checkout session.
4. Frontend redirects to Stripe.
5. Stripe returns to `/verify`.
6. Frontend sends `success` and `orderId` query params to backend.
7. Backend marks order paid when `success === "true"`.

COD flow:

1. Customer submits order from `PlaceOrder`.
2. Backend saves order with `payment: true`.
3. Backend clears cart.
4. Frontend navigates to `/myorders`.

Key concerns:

- Stripe verification trusts client-controlled query parameters.
- Client sends item snapshots, prices, quantities, and total amount.
- Backend does not recalculate totals from food records.
- COD order uses a boolean `payment` field that cannot represent real COD lifecycle states.

## Uploads And Assets

Food images are uploaded through admin to `backend/uploads` using `multer.diskStorage`. The backend serves them with:

```js
app.use("/images", express.static("uploads"))
```

Key concerns:

- Local disk uploads are not durable in many production hosting platforms.
- Upload endpoints are unauthenticated.
- No file size, extension, MIME, or image validation is enforced.
- No CDN/object storage abstraction exists.

## Configuration

Current configuration issues:

- MongoDB URI is hard-coded in `backend/config/db.js`.
- Backend has a local `.env`.
- Frontend API URL is hard-coded in context.
- Admin API URL is hard-coded in assets.
- CORS is globally open.
- No `.env.example` files exist.
- No central config module validates required environment variables.

## Testing And Tooling

Current state:

- No automated test files found.
- No backend test script.
- Frontend/admin have lint and build scripts.
- No CI workflow exists.
- No Docker or deployment manifests exist.

## Production Readiness Risks

Highest-priority current risks:

1. Hard-coded database credentials.
2. Public admin APIs.
3. Client-trusted order pricing and payment state.
4. Stripe path slated for removal but still active.
5. No Clerk integration yet.
6. No request validation.
7. No central error handling.
8. No rate limiting or security headers.
9. Local-disk uploads.
10. No automated tests or CI gates.
