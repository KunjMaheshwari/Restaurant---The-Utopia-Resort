# API Documentation

This document is generated from the backend route, controller, middleware, and model files in `backend/`.

## Base Server

Default local base URL:

```text
http://localhost:4000
```

The server uses:

- `express.json()` for JSON request bodies.
- `cors()` globally with default open CORS behavior.
- `express.static('uploads')` for uploaded food images under `/images`.

## Response Convention

Most JSON endpoints return this general shape:

```json
{
  "success": true
}
```

or:

```json
{
  "success": false,
  "message": "Error"
}
```

Important: the current implementation usually returns HTTP `200 OK` even for validation/auth/application failures. Error semantics are expressed through the `success` boolean, not HTTP status codes.

## Authentication

Protected customer routes use `authMiddleware`.

### Required Header

```http
token: <jwt>
```

The backend does not currently use the standard `Authorization: Bearer <token>` header.

### Auth Middleware Behavior

File: `backend/middleware/auth.js`

1. Reads `token` from request headers.
2. If missing, returns:

```json
{
  "success": false,
  "message": "Not Authorized Login Again"
}
```

3. Verifies JWT with `process.env.JWT_SECRET`.
4. Writes decoded user ID into `req.body.userId`.
5. Calls the route controller.

If verification fails:

```json
{
  "success": false,
  "message": "<jwt error message>"
}
```

## Data Models Referenced by API

### User

```json
{
  "_id": "string",
  "name": "string",
  "email": "string",
  "password": "bcrypt hash",
  "cartData": {
    "foodItemId": 1
  }
}
```

### Food

```json
{
  "_id": "string",
  "name": "string",
  "description": "string",
  "price": 100,
  "image": "uploaded-file-name.png",
  "category": "Salad"
}
```

### Order

```json
{
  "_id": "string",
  "userId": "string",
  "items": [],
  "amount": 150,
  "address": {},
  "status": "Food Processing",
  "date": "2026-05-09T00:00:00.000Z",
  "payment": false
}
```

## Endpoint Summary

| Method | Path | Auth | Middleware | Purpose |
| --- | --- | --- | --- | --- |
| `GET` | `/` | No | None | Health/basic API check. |
| `POST` | `/api/user/register` | No | `express.json()` | Register customer and return JWT. |
| `POST` | `/api/user/login` | No | `express.json()` | Login customer and return JWT. |
| `GET` | `/api/food/list` | No | None | List all food items. |
| `POST` | `/api/food/add` | No | `multer.single('image')` | Add food item with image upload. |
| `POST` | `/api/food/remove` | No | `express.json()` | Remove food item by ID. |
| `GET` | `/images/:filename` | No | `express.static` | Serve uploaded image. |
| `POST` | `/api/cart/get` | Yes | `authMiddleware` | Get authenticated user's cart. |
| `POST` | `/api/cart/add` | Yes | `authMiddleware` | Add/increment cart item. |
| `POST` | `/api/cart/remove` | Yes | `authMiddleware` | Decrement cart item. |
| `GET` | `/api/order/list` | No | None | List all orders for admin panel. |
| `POST` | `/api/order/userorders` | Yes | `authMiddleware` | List authenticated user's orders. |
| `POST` | `/api/order/place` | Yes | `authMiddleware` | Create Stripe order and Checkout session. |
| `POST` | `/api/order/placecod` | Yes | `authMiddleware` | Create cash-on-delivery order. |
| `POST` | `/api/order/status` | No | `express.json()` | Update order status. |
| `POST` | `/api/order/verify` | No | `express.json()` | Verify Stripe redirect result. |

## Root

## `GET /`

Purpose:

- Basic API availability check.

Authentication:

- None.

Request body:

- None.

Query params:

- None.

Middleware:

- None beyond global middleware.

Success response:

```text
API Working
```

Error responses:

- No explicit error response.

Validation rules:

- None.

## User Endpoints

## `POST /api/user/register`

Purpose:

- Create a new customer account.
- Hash password.
- Return JWT.

Authentication:

- None.

Middleware:

- `express.json()`.

Request body:

```json
{
  "name": "Kunj",
  "email": "kunj@example.com",
  "password": "password123"
}
```

Query params:

- None.

Validation rules implemented:

- Email must not already exist.
- Email must pass `validator.isEmail(email)`.
- Password length must be at least 8 characters.
- `name`, `email`, and `password` are required by the Mongoose user schema when saving.

Validation rules missing:

- No email normalization/lowercasing.
- No strong password complexity check beyond length.
- No name length/content validation.
- No explicit missing-field handling before calling `validator.isEmail`.

Success response:

```json
{
  "success": true,
  "token": "jwt-token"
}
```

Known error responses:

Email already exists:

```json
{
  "success": false,
  "message": "User already exists"
}
```

Invalid email:

```json
{
  "success": false,
  "message": "Please enter a valid email"
}
```

Weak password:

```json
{
  "success": false,
  "message": "Please enter a strong password"
}
```

Generic error:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/user/login`

Purpose:

- Authenticate existing customer.
- Return JWT.

Authentication:

- None.

Middleware:

- `express.json()`.

Request body:

```json
{
  "email": "kunj@example.com",
  "password": "password123"
}
```

Query params:

- None.

Validation rules implemented:

- User must exist by email.
- Password must match stored bcrypt hash.

Validation rules missing:

- No explicit required-field validation.
- No rate limiting.
- No account lockout.

Success response:

```json
{
  "success": true,
  "token": "jwt-token"
}
```

Known error responses:

User not found:

```json
{
  "success": false,
  "message": "User does not exist"
}
```

Invalid password:

```json
{
  "success": false,
  "message": "Invalid credentials"
}
```

Generic error:

```json
{
  "success": false,
  "message": "Error"
}
```

## Food Endpoints

## `GET /api/food/list`

Purpose:

- Return all food items.
- Used by customer frontend and admin list.

Authentication:

- None.

Middleware:

- None beyond global middleware.

Request body:

- None.

Query params:

- None.

Validation rules:

- None.

Success response:

```json
{
  "success": true,
  "data": [
    {
      "_id": "food-id",
      "name": "Greek Salad",
      "description": "Food description",
      "price": 120,
      "image": "1726292714537food_1.png",
      "category": "Salad"
    }
  ]
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

Notes:

- No pagination, filtering, sorting, or projection is implemented.

## `POST /api/food/add`

Purpose:

- Add a food item.
- Upload image to local `uploads` folder.
- Store uploaded filename in food document.

Authentication:

- None currently.

Middleware:

- `multer.single('image')`
- Uses disk storage:
  - destination: `uploads`
  - filename: `${Date.now()}${file.originalname}`

Content type:

```http
multipart/form-data
```

Request body form fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | Yes | Food name. |
| `description` | string | Yes | Food description. |
| `price` | number/string | Yes | Stored into Number schema field by Mongoose casting. |
| `category` | string | Yes | Category name. |
| `image` | file | Yes | Must match multer field name `image`. |

Example form-data:

```text
name=Greek Salad
description=Fresh salad
price=120
category=Salad
image=<binary file>
```

Query params:

- None.

Validation rules implemented:

- Required fields are enforced by Mongoose on save.
- `image` must exist for controller to avoid throwing, but this is not explicitly validated.

Validation rules missing:

- No auth/authorization.
- No file size limit.
- No server-side MIME/content validation.
- No category enum.
- No price min/max.
- No name/description length checks.

Success response:

```json
{
  "success": true,
  "message": "Food Added"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/food/remove`

Purpose:

- Remove a food item by ID.
- Delete associated image file from `uploads`.

Authentication:

- None currently.

Middleware:

- `express.json()`.

Request body:

```json
{
  "id": "food-id"
}
```

Query params:

- None.

Validation rules implemented:

- None explicit.

Validation rules missing:

- No auth/authorization.
- No ObjectId validation.
- No check for missing food before accessing `food.image`.

Success response:

```json
{
  "success": true,
  "message": "Food Removed"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `GET /images/:filename`

Purpose:

- Serve uploaded food images from `backend/uploads`.

Authentication:

- None.

Middleware:

- `express.static('uploads')`.

Path params:

| Param | Type | Purpose |
| --- | --- | --- |
| `filename` | string | Uploaded image filename stored in food document. |

Example:

```http
GET /images/1726292714537food_1.png
```

Response:

- Static file bytes if found.
- Express static 404 behavior if missing.

## Cart Endpoints

All cart endpoints require `authMiddleware`.

## `POST /api/cart/get`

Purpose:

- Return authenticated user's cart data.

Authentication:

- Required.

Headers:

```http
token: <jwt>
```

Middleware:

- `authMiddleware`.

Request body:

```json
{}
```

The middleware injects:

```json
{
  "userId": "decoded-user-id"
}
```

Query params:

- None.

Validation rules implemented:

- JWT must verify.

Validation rules missing:

- No check that user still exists before reading `cartData`.

Success response:

```json
{
  "success": true,
  "cartData": {
    "food-id": 2
  }
}
```

Auth error response:

```json
{
  "success": false,
  "message": "Not Authorized Login Again"
}
```

Generic error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/cart/add`

Purpose:

- Increment a food item quantity in authenticated user's cart.

Authentication:

- Required.

Headers:

```http
token: <jwt>
```

Middleware:

- `authMiddleware`.

Request body:

```json
{
  "itemId": "food-id"
}
```

The middleware injects `userId`.

Query params:

- None.

Validation rules implemented:

- JWT must verify.
- If the item key does not exist in cart, quantity becomes `1`.
- Otherwise quantity increments by `1`.

Validation rules missing:

- No item ID validation.
- No check that food item exists.
- No max quantity.
- No atomic update; concurrent writes can conflict.

Success response:

```json
{
  "success": true,
  "message": "Added To Cart"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/cart/remove`

Purpose:

- Decrement a food item quantity in authenticated user's cart.

Authentication:

- Required.

Headers:

```http
token: <jwt>
```

Middleware:

- `authMiddleware`.

Request body:

```json
{
  "itemId": "food-id"
}
```

The middleware injects `userId`.

Query params:

- None.

Validation rules implemented:

- JWT must verify.
- If current quantity is greater than `0`, decrements by `1`.

Validation rules missing:

- No item ID validation.
- No food existence check.
- Does not delete item key when quantity reaches zero.
- No lower-bound cleanup for missing/invalid values.

Success response:

```json
{
  "success": true,
  "message": "Removed From Cart"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## Order Endpoints

## `GET /api/order/list`

Purpose:

- Return all orders for admin panel.

Authentication:

- None currently.

Middleware:

- None beyond global middleware.

Request body:

- None.

Query params:

- None.

Validation rules:

- None.

Success response:

```json
{
  "success": true,
  "data": [
    {
      "_id": "order-id",
      "userId": "user-id",
      "items": [
        {
          "_id": "food-id",
          "name": "Greek Salad",
          "price": 120,
          "quantity": 2
        }
      ],
      "amount": 290,
      "address": {
        "firstName": "Kunj",
        "lastName": "Maheshwari",
        "email": "kunj@example.com",
        "street": "Street",
        "city": "City",
        "state": "State",
        "zipcode": "123456",
        "country": "India",
        "phone": "9999999999"
      },
      "status": "Food Processing",
      "date": "2026-05-09T00:00:00.000Z",
      "payment": false
    }
  ]
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

Notes:

- No authentication despite returning all orders and customer address data.
- No pagination, filtering, sorting, or projection.

## `POST /api/order/userorders`

Purpose:

- Return orders belonging to the authenticated user.

Authentication:

- Required.

Headers:

```http
token: <jwt>
```

Middleware:

- `authMiddleware`.

Request body:

```json
{}
```

The middleware injects `userId`.

Query params:

- None.

Validation rules implemented:

- JWT must verify.

Validation rules missing:

- No pagination.
- No sort.
- No projection.

Success response:

```json
{
  "success": true,
  "data": [
    {
      "_id": "order-id",
      "userId": "user-id",
      "items": [],
      "amount": 150,
      "address": {},
      "status": "Food Processing",
      "date": "2026-05-09T00:00:00.000Z",
      "payment": true
    }
  ]
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/order/place`

Purpose:

- Create an order for Stripe payment.
- Clear the user's cart.
- Create a Stripe Checkout session.
- Return Stripe Checkout URL.

Authentication:

- Required.

Headers:

```http
token: <jwt>
```

Middleware:

- `authMiddleware`.

Request body:

```json
{
  "items": [
    {
      "_id": "food-id",
      "name": "Greek Salad",
      "description": "Food description",
      "price": 120,
      "image": "food.png",
      "category": "Salad",
      "quantity": 2
    }
  ],
  "amount": 290,
  "address": {
    "firstName": "Kunj",
    "lastName": "Maheshwari",
    "email": "kunj@example.com",
    "street": "Street",
    "city": "City",
    "state": "State",
    "zipcode": "123456",
    "country": "India",
    "phone": "9999999999"
  }
}
```

The middleware injects `userId`.

Query params:

- None.

Validation rules implemented:

- JWT must verify.
- Mongoose requires `userId`, `items`, `amount`, and `address`.
- Stripe line items are generated from `req.body.items`.

Validation rules missing:

- No server-side recalculation of prices or total amount.
- No check that items exist in food collection.
- No quantity validation.
- No address validation.
- No phone/email validation for address.
- No Stripe webhook verification at this step.

Success response:

```json
{
  "success": true,
  "session_url": "https://checkout.stripe.com/c/session-id"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

Important behavior:

- Order is saved before Stripe Checkout is completed.
- User cart is cleared before payment is verified.
- Stripe success URL is hard-coded to `http://localhost:5173/verify?...`.

## `POST /api/order/placecod`

Purpose:

- Create a cash-on-delivery order.
- Clear the user's cart.

Authentication:

- Required.

Headers:

```http
token: <jwt>
```

Middleware:

- `authMiddleware`.

Request body:

```json
{
  "items": [
    {
      "_id": "food-id",
      "name": "Greek Salad",
      "price": 120,
      "quantity": 2
    }
  ],
  "amount": 290,
  "address": {
    "firstName": "Kunj",
    "lastName": "Maheshwari",
    "email": "kunj@example.com",
    "street": "Street",
    "city": "City",
    "state": "State",
    "zipcode": "123456",
    "country": "India",
    "phone": "9999999999"
  }
}
```

The middleware injects `userId`.

Query params:

- None.

Validation rules implemented:

- JWT must verify.
- Mongoose requires `userId`, `items`, `amount`, and `address`.
- Controller sets `payment: true`.

Validation rules missing:

- No server-side price calculation.
- No item existence validation.
- No address validation.
- No payment status distinction for COD pending vs paid/collected.

Success response:

```json
{
  "success": true,
  "message": "Order Placed"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/order/status`

Purpose:

- Update an order's status.
- Used by admin panel.

Authentication:

- None currently.

Middleware:

- `express.json()`.

Request body:

```json
{
  "orderId": "order-id",
  "status": "Out for delivery"
}
```

Known frontend statuses:

```text
Food Processing
Out for delivery
Delivered
```

Query params:

- None.

Validation rules implemented:

- None explicit.

Validation rules missing:

- No auth/authorization.
- No ObjectId validation.
- No status enum validation.
- No check that order exists.

Success response:

```json
{
  "success": true,
  "message": "Status Updated"
}
```

Error response:

```json
{
  "success": false,
  "message": "Error"
}
```

## `POST /api/order/verify`

Purpose:

- Verify Stripe redirect result.
- If success is `"true"`, mark order as paid.
- Otherwise delete order.

Authentication:

- None.

Middleware:

- `express.json()`.

Request body:

```json
{
  "orderId": "order-id",
  "success": "true"
}
```

or:

```json
{
  "orderId": "order-id",
  "success": "false"
}
```

Query params:

- None for backend endpoint.
- Frontend `/verify` page reads `success` and `orderId` from browser query params and sends them in the body.

Validation rules implemented:

- Checks whether `success === "true"`.

Validation rules missing:

- No Stripe webhook signature verification.
- No check against Stripe session/payment status.
- No auth or ownership check.
- No ObjectId validation.
- No check that order exists.

Success response when paid:

```json
{
  "success": true,
  "message": "Paid"
}
```

Response when not paid:

```json
{
  "success": false,
  "message": "Not Paid"
}
```

Generic verification error:

```json
{
  "success": false,
  "message": "Not  Verified"
}
```

## Current Validation Matrix

| Endpoint | Validation Implemented | Main Missing Validation |
| --- | --- | --- |
| `POST /api/user/register` | Duplicate email, email format, password length | Required-field checks, normalization, strong password policy. |
| `POST /api/user/login` | User exists, password matches | Required fields, rate limiting, lockout. |
| `GET /api/food/list` | None | Pagination/filter/sort parameters. |
| `POST /api/food/add` | Mongoose required fields indirectly | Auth, file type/size, category enum, price min. |
| `POST /api/food/remove` | None | Auth, ObjectId, existence check. |
| `POST /api/cart/get` | JWT | User existence. |
| `POST /api/cart/add` | JWT | Item ID, food existence, max quantity. |
| `POST /api/cart/remove` | JWT | Item ID, food existence, zero cleanup. |
| `GET /api/order/list` | None | Auth, pagination, projection. |
| `POST /api/order/userorders` | JWT | Pagination, sorting. |
| `POST /api/order/place` | JWT, Mongoose required fields | Server-side amount calculation, item/address validation. |
| `POST /api/order/placecod` | JWT, Mongoose required fields | Server-side amount calculation, item/address validation. |
| `POST /api/order/status` | None | Auth, ObjectId, status enum. |
| `POST /api/order/verify` | `success === "true"` check | Stripe webhook verification, ObjectId, ownership. |

## Middleware Matrix

| Middleware | Applied To | Purpose |
| --- | --- | --- |
| `express.json()` | Global | Parse JSON request bodies. |
| `cors()` | Global | Allow cross-origin browser requests. |
| `express.static('uploads')` | `/images` | Serve uploaded image files. |
| `multer.single('image')` | `POST /api/food/add` | Parse and store uploaded food image. |
| `authMiddleware` | Cart routes, user order routes, place order routes | Verify JWT and inject `userId`. |

## Notes for API Consumers

- Error responses usually use HTTP `200`; check `success`.
- Auth uses `token` header, not `Authorization`.
- Admin endpoints are currently unauthenticated.
- Stripe verification endpoint should not be considered secure in its current form.
- Food image URLs are built as:

```text
<baseUrl>/images/<food.image>
```

- Order and food list endpoints are unpaginated.

