# Project Overview

This repository contains a restaurant food ordering application split into three separate applications:

- `frontend`: customer-facing React/Vite application.
- `admin`: restaurant/admin React/Vite application.
- `backend`: Express/MongoDB API server.

The application lets customers browse food items, add items to a cart, register or log in, place orders using cash on delivery or Stripe Checkout, and view their order history. The admin app lets operators add/remove food items and update order statuses.

## 1. Tech Stack Used

### Frontend

- React 18
- Vite 5
- React Router DOM 6
- Axios
- React Toastify
- Local Storage for token persistence
- React Context API for shared customer app state

### Admin

- React 18
- Vite 5
- React Router DOM 6
- Axios
- React Toastify

### Backend

- Node.js
- Express 4
- MongoDB Atlas
- Mongoose 8
- JSON Web Tokens using `jsonwebtoken`
- Password hashing using `bcrypt`
- Request validation helper using `validator`
- File uploads using `multer`
- Static image serving using Express static middleware
- Stripe Checkout using `stripe`
- Environment loading using `dotenv`
- CORS using `cors`

## 2. Folder Structure Explanation

```text
.
├── admin
│   ├── public
│   ├── src
│   │   ├── assets
│   │   │   └── Static admin images and shared constants.
│   │   ├── components
│   │   │   ├── Navbar
│   │   │   └── Sidebar
│   │   ├── pages
│   │   │   ├── Add
│   │   │   ├── List
│   │   │   └── Orders
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── backend
│   ├── config
│   │   └── db.js
│   ├── controllers
│   │   ├── cartController.js
│   │   ├── foodController.js
│   │   ├── orderController.js
│   │   └── userController.js
│   ├── middleware
│   │   └── auth.js
│   ├── models
│   │   ├── foodModel.js
│   │   ├── orderModel.js
│   │   └── userModel.js
│   ├── routes
│   │   ├── cartRoute.js
│   │   ├── foodRoute.js
│   │   ├── orderRoute.js
│   │   └── userRoute.js
│   ├── uploads
│   ├── package.json
│   └── server.js
└── frontend
    ├── public
    ├── src
    │   ├── Context
    │   │   └── StoreContext.jsx
    │   ├── assets
    │   ├── components
    │   │   ├── AppDownload
    │   │   ├── ExploreMenu
    │   │   ├── FoodDisplay
    │   │   ├── FoodItem
    │   │   ├── Footer
    │   │   ├── Header
    │   │   ├── LoginPopup
    │   │   └── Navbar
    │   ├── pages
    │   │   ├── Cart
    │   │   ├── Home
    │   │   ├── MyOrders
    │   │   ├── PlaceOrder
    │   │   └── Verify
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── package.json
    └── vite.config.js
```

## 3. Frontend Architecture

The customer frontend is a single-page React application.

### Entry Point

`frontend/src/main.jsx` renders the app inside:

- `BrowserRouter` for route handling.
- `StoreContextProvider` for global app state.

### App Routing

`frontend/src/App.jsx` defines the customer routes:

| Route | Component | Purpose |
| --- | --- | --- |
| `/` | `Home` | Displays header, category menu, food list, and app download section. |
| `/cart` | `Cart` | Shows cart items, totals, delivery fee, and checkout navigation. |
| `/order` | `PlaceOrder` | Collects delivery details and places COD or Stripe orders. |
| `/myorders` | `MyOrders` | Displays current user's orders. |
| `/verify` | `Verify` | Handles Stripe redirect result and verifies order payment. |

### Component Flow

- `Home` owns the selected category state.
- `ExploreMenu` changes the selected category.
- `FoodDisplay` reads `food_list` from context and filters by category.
- `FoodItem` renders an item card and updates cart state through context methods.
- `Navbar` reads cart total and auth token from context.
- `LoginPopup` posts login/register requests and stores the returned JWT.
- `Cart` calculates totals and sends users to checkout.
- `PlaceOrder` builds the order payload and calls payment/order APIs.
- `Verify` confirms Stripe result using query parameters.
- `MyOrders` fetches authenticated user orders.

### API Base URL

The customer app uses a hard-coded backend URL in `frontend/src/Context/StoreContext.jsx`:

```js
const url = "https://restaurant-the-utopia-resort-admin-m7zvp0a5x.vercel.app";
```

There is also a commented Render URL. This should be moved to an environment variable for production.

## 4. Backend Architecture

The backend is an Express API using a conventional route/controller/model structure.

### Entry Point

`backend/server.js`:

- Creates an Express app.
- Enables JSON body parsing.
- Enables CORS globally.
- Connects to MongoDB.
- Mounts API routers.
- Serves uploaded images from `/images`.
- Starts the server on `process.env.PORT || 4000`.

### Layers

- `routes`: Defines HTTP endpoints and route-specific middleware.
- `controllers`: Implements request handling and database operations.
- `models`: Defines Mongoose schemas and MongoDB collections.
- `middleware`: Contains JWT authentication middleware.
- `config`: Contains MongoDB connection logic.
- `uploads`: Stores uploaded food images.

### Backend Routes Mounted in `server.js`

```js
app.use("/api/user", userRouter)
app.use("/api/food", foodRouter)
app.use("/images", express.static("uploads"))
app.use("/api/cart", cartRouter)
app.use("/api/order", orderRouter)
```

## 5. Database Schema / Models

MongoDB is accessed through Mongoose. The app uses three models.

### User Model

File: `backend/models/userModel.js`

Collection model name: `user`

Fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | String | Yes | Customer name. |
| `email` | String | Yes | Unique email. |
| `password` | String | Yes | Bcrypt-hashed password. |
| `cartData` | Object | No | Maps food item IDs to quantities. Defaults to `{}`. |

The schema uses `{ minimize: false }` so empty cart objects are preserved.

### Food Model

File: `backend/models/foodModel.js`

Collection model name: `food`

Fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | String | Yes | Food item name. |
| `description` | String | Yes | Food item description. |
| `price` | Number | Yes | Item price. |
| `image` | String | Yes | Uploaded image filename. |
| `category` | String | Yes | Menu category. |

### Order Model

File: `backend/models/orderModel.js`

Collection model name: `order`

Fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `userId` | String | Yes | User ID stored as a string. |
| `items` | Array | Yes | Snapshot of ordered food items with quantity. |
| `amount` | Number | Yes | Total order amount. |
| `address` | Object | Yes | Delivery address object from frontend form. |
| `status` | String | No | Defaults to `Food Processing`. |
| `date` | Date | No | Defaults to `Date.now()`. |
| `payment` | Boolean | No | Defaults to `false`; set true after COD order or Stripe verification. |

## 6. Authentication Flow

Authentication exists only for customer users. The admin app has no authentication.

### Registration

1. Customer opens the login popup and selects sign up.
2. `LoginPopup` submits name, email, and password to `POST /api/user/register`.
3. Backend checks whether the email already exists.
4. Backend validates email format using `validator.isEmail`.
5. Backend requires password length of at least 8 characters.
6. Backend hashes the password with bcrypt.
7. Backend saves the user.
8. Backend signs a JWT containing `{ id: user._id }`.
9. Frontend stores the token in React context and `localStorage`.

### Login

1. Customer submits email and password to `POST /api/user/login`.
2. Backend finds the user by email.
3. Backend compares the password with bcrypt.
4. Backend signs a JWT containing `{ id: user._id }`.
5. Frontend stores the token in React context and `localStorage`.
6. Frontend loads saved cart data from the backend.

### Authenticated Requests

Protected customer endpoints use `backend/middleware/auth.js`.

The frontend sends the token in a custom `token` request header:

```js
{ headers: { token } }
```

The middleware:

1. Reads `req.headers.token`.
2. Verifies it using `process.env.JWT_SECRET`.
3. Writes the decoded user ID into `req.body.userId`.
4. Calls `next()`.

Protected routes:

- `POST /api/cart/get`
- `POST /api/cart/add`
- `POST /api/cart/remove`
- `POST /api/order/userorders`
- `POST /api/order/place`
- `POST /api/order/placecod`

## 7. API Routes and Their Purpose

### User Routes

Base path: `/api/user`

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/register` | No | Create a new customer account and return JWT. |
| `POST` | `/login` | No | Authenticate customer and return JWT. |

### Food Routes

Base path: `/api/food`

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/list` | No | Return all food items. Used by customer and admin apps. |
| `POST` | `/add` | No | Upload an image and create a food item. Used by admin app. |
| `POST` | `/remove` | No | Delete a food item and remove its image from disk. Used by admin app. |

### Cart Routes

Base path: `/api/cart`

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/get` | Yes | Return the current user's saved cart. |
| `POST` | `/add` | Yes | Increment an item quantity in the user's cart. |
| `POST` | `/remove` | Yes | Decrement an item quantity in the user's cart. |

### Order Routes

Base path: `/api/order`

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/list` | No | Return all orders for the admin panel. |
| `POST` | `/userorders` | Yes | Return orders belonging to the authenticated user. |
| `POST` | `/place` | Yes | Create an order and Stripe Checkout session. |
| `POST` | `/placecod` | Yes | Create a cash-on-delivery order. |
| `POST` | `/status` | No | Update an order status. Used by admin app. |
| `POST` | `/verify` | No | Mark Stripe order as paid or delete unpaid order after redirect. |

### Static Asset Route

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/images/:filename` | Serves uploaded food item images from `backend/uploads`. |

## 8. State Management Approach

### Customer Frontend

The customer frontend uses React Context in `frontend/src/Context/StoreContext.jsx`.

Shared state:

- `food_list`: food items fetched from the backend.
- `cartItems`: object mapping food item IDs to quantities.
- `token`: JWT from local storage or login/register response.
- `currency`: display currency.
- `deliveryCharge`: fixed delivery charge.
- `url`: backend API base URL.

Shared methods:

- `addToCart(itemId)`
- `removeFromCart(itemId)`
- `getTotalCartAmount()`
- `fetchFoodList()`
- `loadCartData(token)`
- `setCartItems`
- `setToken`

Cart operations are optimistic: the UI updates local state first, then sends the backend request if a token exists.

### Admin Frontend

The admin app does not use global state management. Each page owns its own local state:

- `Add`: form data and selected image.
- `List`: food item list.
- `Orders`: order list.

## 9. Deployment Configuration

There is no complete deployment configuration in the repository.

Existing deployment-related files:

- `frontend/vite.config.js`: Vite dev server on port `5173`.
- `admin/vite.config.js`: Vite dev server on port `5174`.
- `backend/server.js`: Express server reads `process.env.PORT` with fallback `4000`.

No repository-level deployment files were found for:

- Docker
- Docker Compose
- Render
- Railway
- Fly.io
- Vercel
- Netlify
- CI/CD pipelines

The apps currently rely on hard-coded service URLs:

- Customer frontend uses a deployed URL in `StoreContext.jsx`.
- Admin app uses `http://localhost:4000` in `admin/src/assets/assets.js`.
- Backend Stripe success/cancel redirect uses `http://localhost:5173`.

This means deployment requires manual source edits or platform-specific environment overrides that are not represented in this repository.

## 10. Environment Variables Used

Backend `.env` currently contains:

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Secret used to sign and verify customer JWTs. |
| `STRIPE_SECRET_KEY` | Stripe secret key used to create Checkout sessions. |

Backend also optionally uses:

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port, with fallback to `4000`. |

Important observations:

- MongoDB connection string is not read from an environment variable. It is hard-coded in `backend/config/db.js`.
- Stripe secret key is present in `.env` in the repository working tree.
- Frontend and admin API base URLs are not environment-driven.
- Stripe frontend redirect URL is hard-coded in `backend/controllers/orderController.js`.

## 11. Third-Party Services / Libraries

### Services

- MongoDB Atlas: database hosting.
- Stripe Checkout: card payment flow.

### Backend Libraries

- `express`: API server.
- `mongoose`: MongoDB object modeling.
- `cors`: cross-origin requests.
- `dotenv`: environment variable loading.
- `bcrypt`: password hashing.
- `jsonwebtoken`: JWT creation and verification.
- `validator`: email validation.
- `multer`: image upload handling.
- `stripe`: Stripe Checkout API.
- `nodemon`: development server reloading.

### Frontend/Admin Libraries

- `react`
- `react-dom`
- `react-router-dom`
- `axios`
- `react-toastify`
- `@vitejs/plugin-react`
- `vite`
- ESLint packages

## 12. Potential Architectural Issues

- The repository contains three independent apps with duplicated configuration patterns and no shared config layer.
- API URLs are hard-coded in source files instead of environment variables.
- The admin app talks directly to unauthenticated backend admin endpoints.
- Backend does not separate public customer routes from privileged admin routes at an authorization level.
- Cart data is stored as a flexible object inside the user document, which is simple but can become hard to query, validate, or migrate.
- Order `items` and `address` are stored as untyped `Array` and `Object` fields, reducing schema validation.
- Order `userId` is stored as `String` instead of `ObjectId`, limiting relational consistency and query tooling.
- The backend contains payment, order creation, cart clearing, and redirect URL concerns in one controller without clear service boundaries.
- Uploaded images are stored on local disk, which is fragile for serverless or horizontally scaled deployments.
- There is no centralized error handling middleware.
- There is no request schema validation layer for API payloads.
- API responses often return HTTP 200 even for failures, relying on `{ success: false }`.

## 13. Missing Production-Grade Features

- Admin authentication and role-based access control.
- Secure secret management.
- Environment-specific configuration.
- Stripe webhook verification for reliable payment confirmation.
- Input validation for all backend request bodies.
- File upload restrictions beyond basic multer storage.
- Rate limiting for login/register and write endpoints.
- Centralized logging.
- Centralized error handling.
- Request IDs or tracing.
- Health check endpoint beyond the basic `/` route.
- Automated tests.
- CI/CD configuration.
- Database indexes beyond the user email uniqueness constraint.
- Pagination for food and order lists.
- Search/filter APIs.
- Order cancellation/refund flow.
- Inventory or availability controls.
- Admin audit trail for status changes and menu changes.
- User profile management.
- Password reset/email verification.
- Token expiration and refresh strategy.
- HTTPS/CORS allowlist configuration.
- Production image storage such as S3, Cloudinary, or equivalent.
- Data backups and migration strategy.

## 14. Security Observations

- MongoDB credentials are hard-coded in `backend/config/db.js`.
- Stripe secret key exists in the local `.env` file and should be treated as exposed if committed or shared.
- JWT secret is weak and hard-coded in `.env`.
- JWTs are created without an expiration.
- Tokens are stored in `localStorage`, which is vulnerable if XSS occurs.
- The backend accepts tokens through a custom `token` header instead of the conventional `Authorization: Bearer <token>` format.
- Admin endpoints are unauthenticated:
  - Add food.
  - Remove food.
  - List all orders.
  - Update order status.
- Payment verification is based on frontend redirect query parameters instead of Stripe webhooks. A user can potentially manipulate `success=true&orderId=...`.
- `POST /api/order/status` can update any order without authentication.
- `GET /api/order/list` exposes all orders without authentication.
- `POST /api/food/remove` can delete any food item without authentication.
- File upload accepts image MIME types from the client-side input but does not enforce robust server-side validation for file type, size, or content.
- Uploaded filenames include original filenames and are stored on local disk.
- CORS is globally open with `app.use(cors())`.
- Error responses may leak raw JWT verification messages.
- No rate limiting is present on authentication endpoints.
- No sanitization layer is present for user-submitted strings.

## 15. Performance Observations

- Food list and order list endpoints return all records without pagination.
- Admin order list reverses data client-side after fetching all orders.
- Cart total calculation loops over cart items and uses `food_list.find` for each item, making it O(cart items × food items).
- Cart updates send one request per increment/decrement, which can create many writes during rapid interaction.
- Cart data is embedded in the user document, so every cart update writes part of the user document.
- Images are served by the Express process from local disk, with no CDN, caching headers, or image optimization.
- The frontend initially imports a large static `food_list` in assets but then replaces it with backend data; this is unnecessary bundle weight if the static list is not used elsewhere.
- No backend compression or HTTP caching middleware is configured.
- No database indexes are defined for common order queries such as `userId` or `date`.
- Stripe Checkout session creation is synchronous during order placement, which is expected, but order creation and cart clearing occur before payment is confirmed.

## 16. Code Quality Observations

- The codebase is easy to follow and uses a clear route/controller/model structure.
- Naming is mostly consistent and readable.
- The frontend is componentized into pages and reusable components.
- The customer app has a single context that centralizes API URL, cart state, auth token, and food data.
- There is duplicated configuration across frontend/admin apps.
- Several values should be constants or environment variables:
  - API base URLs.
  - Stripe redirect URL.
  - Currency.
  - Delivery charge.
  - MongoDB URI.
- Some imports are unused or shadowed:
  - `StoreContext.jsx` imports `food_list` but also declares state named `food_list`.
  - `FoodItem.jsx` has an unused local `itemCount` state.
  - `Verify.jsx` destructures `setSearchParams` but does not use it.
- Some array `.map()` calls are used for side effects instead of returning mapped values.
- Many controller responses do not set appropriate HTTP status codes.
- Controller logic would benefit from validation and early error handling.
- The order/payment flow would be safer if split into smaller services.
- Models use broad `Object` and `Array` types where nested schemas would improve validation and documentation.
- Comments are minimal and mostly helpful, but some are stale or misleading, such as the repeated "Placing User Order for Frontend using stripe" comment above the COD function.

## End-to-End Application Flow

### Customer Browsing Flow

1. A user visits the customer frontend.
2. `frontend/src/main.jsx` mounts the React app with routing and `StoreContextProvider`.
3. `StoreContextProvider` calls `fetchFoodList()` during initial load.
4. The frontend sends `GET /api/food/list` to the backend.
5. Express routes the request through `/api/food` to `foodRouter`.
6. `foodRouter.get("/list")` calls `listFood`.
7. `listFood` queries MongoDB with `foodModel.find({})`.
8. MongoDB returns all food documents.
9. Backend returns `{ success: true, data: foods }`.
10. Frontend stores the food list in context.
11. `Home`, `FoodDisplay`, and `FoodItem` render the menu using the context data.
12. Each image is loaded from `/images/:filename`, which Express serves from `backend/uploads`.

### Authentication Flow

1. User opens the login popup.
2. User submits login or registration form.
3. Frontend posts to either:
   - `POST /api/user/login`
   - `POST /api/user/register`
4. Backend validates credentials or creates the user.
5. Backend signs a JWT containing the MongoDB user ID.
6. Frontend stores the JWT in context and `localStorage`.
7. Frontend calls `loadCartData()` to fetch the user's saved cart.
8. Backend verifies the JWT, injects `userId` into the request body, reads the user document, and returns `cartData`.

### Cart Flow

1. User clicks add/remove on a food item.
2. `FoodItem` calls `addToCart` or `removeFromCart` from context.
3. Context immediately updates local `cartItems`.
4. If authenticated, context posts to:
   - `POST /api/cart/add`
   - `POST /api/cart/remove`
5. `authMiddleware` verifies the JWT and writes `req.body.userId`.
6. Cart controller loads the user from MongoDB.
7. Controller mutates `user.cartData[itemId]`.
8. Controller saves the new cart object with `findByIdAndUpdate`.
9. Backend returns a success response.
10. Cart totals are recalculated in the frontend from `cartItems` and `food_list`.

### Cash-on-Delivery Order Flow

1. User goes to `/cart` and clicks checkout.
2. User is sent to `/order`.
3. `PlaceOrder` blocks unauthenticated users and empty carts.
4. User fills delivery information and selects COD.
5. Frontend builds `orderItems` from `food_list` and `cartItems`.
6. Frontend posts order data to `POST /api/order/placecod` with JWT.
7. `authMiddleware` verifies the JWT and injects `userId`.
8. `placeOrderCod` creates an order with:
   - user ID
   - ordered items
   - amount
   - address
   - `payment: true`
9. Backend saves the order in MongoDB.
10. Backend clears the user's cart in MongoDB.
11. Frontend clears local cart state and navigates to `/myorders`.
12. `MyOrders` fetches the user's orders with `POST /api/order/userorders`.
13. Backend queries `orderModel.find({ userId })`.
14. Frontend renders order status and details.

### Stripe Order Flow

1. User fills delivery information and selects Stripe.
2. Frontend posts order data to `POST /api/order/place` with JWT.
3. `authMiddleware` verifies the JWT and injects `userId`.
4. `placeOrder` creates an order in MongoDB with `payment: false`.
5. Backend clears the user's cart immediately.
6. Backend creates Stripe Checkout line items from the order items.
7. Backend adds a delivery charge line item.
8. Backend creates a Stripe Checkout session.
9. Backend returns the Stripe `session.url`.
10. Frontend redirects the browser to Stripe Checkout.
11. Stripe redirects back to:
    - `/verify?success=true&orderId=<id>` on success.
    - `/verify?success=false&orderId=<id>` on cancel.
12. `Verify` reads query parameters.
13. Frontend posts `{ success, orderId }` to `POST /api/order/verify`.
14. If `success === "true"`, backend marks the order `payment: true`.
15. Otherwise, backend deletes the order.
16. Frontend navigates to `/myorders` on success or `/` on failure.

### Admin Menu Management Flow

1. Admin opens the admin Vite app.
2. Sidebar routes to `/add`, `/list`, or `/orders`.
3. On `/add`, admin fills food details and selects an image.
4. Admin app posts `multipart/form-data` to `POST /api/food/add`.
5. Multer stores the image in `backend/uploads`.
6. `addFood` saves the food document with the uploaded filename.
7. On `/list`, admin app fetches `GET /api/food/list`.
8. Admin can remove an item by posting to `POST /api/food/remove`.
9. Backend deletes the image from `uploads` and removes the food document.

### Admin Order Management Flow

1. Admin opens `/orders`.
2. Admin app sends `GET /api/order/list`.
3. Backend returns all order documents.
4. Admin app renders the orders and their delivery information.
5. Admin changes an order status using the dropdown.
6. Admin app posts `orderId` and `status` to `POST /api/order/status`.
7. Backend updates the order status in MongoDB.
8. Admin app refetches all orders and displays the updated state.

