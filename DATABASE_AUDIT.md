# Database Audit

This audit covers the MongoDB/Mongoose data architecture used by the backend. It is based on the Mongoose models, database connection code, and controller query patterns. No database or code changes were made.

## Executive Summary

The database design is simple and suitable for a prototype food ordering app. It has three collections through Mongoose models:

- `user`
- `food`
- `order`

The design stores cart data directly inside the user document, stores food catalog items separately, and stores order snapshots with embedded item/address data. This keeps implementation simple, but the schema is weakly constrained and will create correctness, security, query, and scalability problems in production.

The highest-risk database issues are:

- MongoDB Atlas connection string is hard-coded in source.
- `order.userId` is a `String`, not a proper `ObjectId` reference.
- `order.items`, `order.address`, and `user.cartData` are broad unvalidated `Array`/`Object` fields.
- Orders trust client-provided item snapshots, prices, quantities, and totals.
- Cart updates are read-modify-write operations and can lose concurrent updates.
- No indexes exist for common order queries.
- No transaction is used for multi-step order/cart/payment flows.

## 1. All Models / Schema Explanation

## User Model

File: `backend/models/userModel.js`

Mongoose model name:

```js
mongoose.model("user", userSchema)
```

Schema:

| Field | Type | Required | Constraint / Default | Purpose |
| --- | --- | --- | --- | --- |
| `name` | `String` | Yes | None | Customer display/name field. |
| `email` | `String` | Yes | `unique: true` | Customer login identifier. |
| `password` | `String` | Yes | None | Bcrypt-hashed password. |
| `cartData` | `Object` | No | `{}` | Cart quantity map keyed by food item ID. |

Schema options:

```js
{ minimize: false }
```

This keeps empty objects like `cartData: {}` in MongoDB instead of removing them.

### User Data Shape Example

```json
{
  "_id": "ObjectId",
  "name": "Customer Name",
  "email": "customer@example.com",
  "password": "$2b$10$...",
  "cartData": {
    "foodItemId1": 2,
    "foodItemId2": 1
  }
}
```

### User Model Observations

- `email` uniqueness is the only explicit index-like constraint in the models.
- Email is not normalized to lowercase before storage.
- `cartData` has no schema for keys or values.
- There is no timestamp metadata such as `createdAt` or `updatedAt`.
- Password is correctly stored as a hash by controller logic, but the schema itself does not enforce hashed format.

## Food Model

File: `backend/models/foodModel.js`

Mongoose model name:

```js
mongoose.model("food", foodSchema)
```

Schema:

| Field | Type | Required | Constraint / Default | Purpose |
| --- | --- | --- | --- | --- |
| `name` | `String` | Yes | None | Food item name. |
| `description` | `String` | Yes | None | Food item description. |
| `price` | `Number` | Yes | None | Food item price. |
| `image` | `String` | Yes | None | Uploaded image filename. |
| `category` | `String` | Yes | None | Menu category. |

### Food Data Shape Example

```json
{
  "_id": "ObjectId",
  "name": "Greek Salad",
  "description": "Food description",
  "price": 120,
  "image": "1726292714537food_1.png",
  "category": "Salad"
}
```

### Food Model Observations

- No price minimum or maximum.
- No category enum/allowlist.
- No unique constraint on `name`.
- No availability/status field.
- No inventory tracking.
- No timestamps.
- `image` stores a local filename, coupling database records to local disk storage.

## Order Model

File: `backend/models/orderModel.js`

Mongoose model name:

```js
mongoose.model("order", orderSchema)
```

Schema:

| Field | Type | Required | Constraint / Default | Purpose |
| --- | --- | --- | --- | --- |
| `userId` | `String` | Yes | None | ID of customer who placed order. |
| `items` | `Array` | Yes | None | Snapshot of ordered food items and quantities. |
| `amount` | `Number` | Yes | None | Total order amount. |
| `address` | `Object` | Yes | None | Delivery address snapshot. |
| `status` | `String` | No | `"Food Processing"` | Fulfillment status. |
| `date` | `Date` | No | `Date.now()` | Order creation date. |
| `payment` | `Boolean` | No | `false` | Payment state flag. |

### Order Data Shape Example

```json
{
  "_id": "ObjectId",
  "userId": "user-id-as-string",
  "items": [
    {
      "_id": "food-id",
      "name": "Greek Salad",
      "price": 120,
      "description": "...",
      "image": "...",
      "category": "Salad",
      "quantity": 2
    }
  ],
  "amount": 290,
  "address": {
    "firstName": "A",
    "lastName": "B",
    "email": "customer@example.com",
    "street": "Street",
    "city": "City",
    "state": "State",
    "zipcode": "123456",
    "country": "Country",
    "phone": "9999999999"
  },
  "status": "Food Processing",
  "date": "Date",
  "payment": false
}
```

### Order Model Observations

- `userId` is not a Mongoose `ObjectId` reference to `user`.
- `items` is not a typed subdocument array.
- `address` is not a typed subdocument.
- `status` has no enum.
- `amount` has no minimum.
- `payment` is a boolean only; it does not distinguish unpaid, paid, failed, refunded, COD pending, COD collected, etc.
- No Stripe session/payment intent ID is stored.
- No timestamps beyond `date`.

## 2. Relationship Mapping

## Current Logical Relationships

```text
User
├── owns cartData object
│   └── keys are Food _id strings
└── has many Orders
    └── matched by Order.userId string

Food
├── referenced indirectly by User.cartData keys
└── copied into Order.items snapshots

Order
├── belongs to one User by userId string
├── embeds item snapshots in items[]
└── embeds delivery address snapshot in address
```

## Relationship Details

### User to Cart

The user's cart is embedded in the `user` document:

```json
{
  "cartData": {
    "foodId": 2
  }
}
```

There is no separate `cart` collection.

Benefits:

- Simple lookup by user.
- Simple reset after order placement.

Risks:

- No schema validation for item IDs or quantities.
- No database-level relationship to food records.
- Concurrent cart updates can overwrite each other.
- The user document grows as the cart grows.

### User to Order

Orders store:

```js
userId: { type: String, required: true }
```

This is a logical reference only. It is not declared as:

```js
type: mongoose.Schema.Types.ObjectId,
ref: "user"
```

Benefits:

- Easy to assign from JWT decoded ID.

Risks:

- Weaker type consistency.
- No population support.
- Harder to enforce referential integrity.
- Query/index design is less explicit.

### Food to Order

Orders embed item snapshots in `items`.

Benefits:

- Historical orders preserve item name/price/image as they were submitted.
- No need to join/populate food items when reading orders.

Risks:

- Current implementation trusts client-provided snapshots.
- Food item changes do not affect old orders, which is good for history, but bad if the snapshot was tampered with.
- No structured schema for snapshot fields.

## 3. Indexing Issues

## Existing Indexes

Only one index is implied in schema:

- `users.email` through `unique: true`.

Note: In Mongoose, `unique: true` creates a unique index; it is not a validator by itself.

## Missing Indexes

### Orders by User

Query:

```js
orderModel.find({ userId: req.body.userId })
```

Recommended index:

```js
{ userId: 1, date: -1 }
```

Reason:

- User order history should be filtered by user and sorted newest-first.

### Admin Orders by Date

Query:

```js
orderModel.find({})
```

Future production query should likely sort/paginate by date.

Recommended index:

```js
{ date: -1 }
```

### Orders by Status

Admin workflows often filter by status:

```js
{ status: 1, date: -1 }
```

### Food by Category

The frontend filters by category client-side today. If filtering moves server-side:

```js
{ category: 1 }
```

### Food Name Search

If search is added:

```js
{ name: "text", description: "text" }
```

or Atlas Search for richer search.

## Indexing Risks

- Order collection will degrade first because order count grows continuously.
- Admin order list has no sort/index/pagination strategy.
- User order history can become slow for long-term customers.
- No index review or migration process exists.

## 4. Query Optimization Opportunities

## Current Query Patterns

| Query | Current Use | Issue |
| --- | --- | --- |
| `foodModel.find({})` | Food list | Returns all food documents without pagination/projection. |
| `orderModel.find({})` | Admin order list | Returns all orders and all PII. |
| `orderModel.find({ userId })` | User order list | No index, pagination, sort, or projection. |
| `userModel.findById(...)` | Cart operations | Reads full user document for cart only. |
| `userModel.findByIdAndUpdate(..., { cartData })` | Cart writes | Rewrites cart object after read-modify-write. |

## Optimization Recommendations

### Food List

- Add pagination if menu grows.
- Add category filter server-side.
- Use projection for fields needed by menu cards.
- Use `.lean()` for read-only responses.
- Cache food list if menu changes infrequently.

### Admin Order List

- Add pagination.
- Sort by `date: -1` server-side.
- Add status filter.
- Return only fields needed by list view.
- Use `.lean()`.

### User Order List

- Add pagination.
- Sort by `date: -1`.
- Index `{ userId: 1, date: -1 }`.
- Use `.lean()`.

### Cart Updates

Current pattern:

1. Read user.
2. Mutate `cartData`.
3. Write entire `cartData`.

Better pattern:

- Use atomic `$inc` on `cartData.<itemId>`.
- Use `$unset` or cleanup when quantity becomes zero.
- Validate item ID before update.

### Order Creation

Current pattern:

1. Trust client order items and amount.
2. Save order.
3. Clear cart.
4. Create Stripe session.

Better pattern:

- Read food items by IDs.
- Calculate server-side subtotal.
- Use transaction for order/cart state changes.
- Store payment/session identifiers.
- Confirm payment through webhook.

## 5. Potential Data Inconsistency Risks

## Order Amount Can Diverge From Real Food Prices

The frontend sends `amount`, `items`, and `item.price`. Backend stores and charges using client data.

Risk:

- Users can manipulate order totals.
- Orders can contain prices that never existed in the food collection.

## Order Items Can Reference Deleted or Fake Food Items

Because `items` is a broad array and not validated against `food`, any object can be stored.

Risk:

- Orders can contain fake items.
- Admin order view may display inconsistent or malformed order data.

## Cart Can Reference Deleted Food Items

`cartData` keys are food IDs but are not enforced as references.

Risk:

- Deleting a food item leaves stale cart entries in user documents.
- Cart totals can fail or silently ignore missing items.

## Concurrent Cart Updates Can Lose Writes

Two rapid cart updates can both read the same `cartData`, mutate independently, and write back stale data.

Risk:

- Incorrect cart quantities.
- User sees different cart state between frontend and backend.

## Order Save and Cart Clear Are Not Transactional

Order placement saves an order and then clears cart.

Risk:

- If order save succeeds but cart clear fails, cart remains.
- If cart clear succeeds but Stripe session fails, user may lose cart while order/payment is incomplete.

## Food Delete and Image Delete Are Not Transactional

Food removal deletes image and database record separately.

Risk:

- Missing files for existing food records.
- Orphaned files after failed DB delete.
- Broken image references.

## Payment Boolean Is Too Ambiguous

`payment: true` is used for COD orders and verified Stripe payments.

Risk:

- COD "pay later" orders are indistinguishable from paid card orders.
- Refunds, failures, partial payments, and disputes cannot be represented.

## User Deletion Would Orphan Orders

There is no delete user flow today, but if added, orders use string `userId` and no constraints.

Risk:

- Orders can remain with no valid user relationship.

## 6. Scalability Concerns

## Embedded Cart Data

Works for small carts, but has limits:

- User document grows with cart.
- Writes target the user document.
- Hard to query cart contents globally.
- No per-cart timestamps.
- Race conditions under rapid updates.

## Unbounded Order Collection Reads

Admin order list reads all orders.

Risk:

- Slow API response.
- High memory usage.
- Large payloads.
- Poor admin UX.

## Local Image Filename Storage

Food records store local filenames.

Risk:

- Scaling across multiple backend instances breaks image availability.
- Serverless deployments may lose uploaded files.
- No CDN/cache integration.

## Broad Object/Array Fields

`cartData`, `items`, and `address` can grow or vary unpredictably.

Risk:

- Harder migrations.
- Harder analytics.
- Harder indexing.
- More defensive frontend/admin code needed.

## Lack of Archival Strategy

Orders grow over time. There is no archival, partitioning, retention, or reporting model.

## 7. Normalization Review

## Current Normalization Level

The database is partially denormalized:

- Food catalog is normalized into `food`.
- User cart is embedded in `user`.
- Order items and address are embedded snapshots in `order`.
- User-to-order relation is represented by a string field.

## What Is Reasonable

Embedding order item snapshots is normal for commerce systems because historical orders should preserve item details at purchase time.

Embedding address snapshots is also reasonable because delivery addresses should represent the submitted order address, not a mutable user profile address.

## What Needs Improvement

### Cart

Current:

```js
cartData: Object
```

Better options:

1. Keep embedded cart but make it structured:

```js
cartItems: [
  {
    foodId: ObjectId,
    quantity: Number,
    updatedAt: Date
  }
]
```

2. Move to separate `cart` collection:

```text
carts
├── userId
├── items[]
└── updatedAt
```

### Orders

Current:

```js
items: Array
address: Object
```

Better:

- Use subdocument schemas for item snapshots and address.
- Store both `foodId` and snapshot fields.
- Store `paymentMethod` and `paymentStatus`.
- Store provider identifiers for Stripe.

### User Reference

Current:

```js
userId: String
```

Better:

```js
userId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "user",
  required: true,
  index: true
}
```

## 8. Security Concerns

## Hard-Coded Database Credentials

File:

- `backend/config/db.js`

Risk:

- Database credentials are exposed in source.
- Credentials must be rotated if the repository has been shared or committed.

Production fix:

- Use `process.env.MONGODB_URI`.
- Restrict Atlas network access.
- Use least-privilege database users.

## Weak Schema Validation Allows Malicious Payloads

Broad fields:

- `cartData`
- `items`
- `address`

Risk:

- Unexpected nested data can be stored.
- Potential NoSQL/operator-style payloads are harder to reason about.
- Data exfiltration or UI rendering issues can result downstream.

## Unauthenticated Admin Reads Expose PII

`GET /api/order/list` returns all orders, including addresses and phone numbers, without auth.

Database impact:

- Sensitive order data is stored and exposed with no access control.

## Client-Trusted Order Data

Backend stores item prices and totals from the frontend.

Risk:

- Database can contain fraudulent orders and manipulated totals.

## No Audit Fields

Missing:

- `createdAt`
- `updatedAt`
- `createdBy`
- `updatedBy`
- status history

Risk:

- Hard to investigate data changes or admin misuse.

## 9. Missing Constraints / Validations

## User

Missing:

- Email lowercase/trim.
- Email format at schema level.
- Name length min/max.
- Password hash field selection control.
- Timestamps.

Suggested constraints:

- `email: { lowercase: true, trim: true, unique: true, index: true }`
- `name` min/max length.
- `password` with `select: false`.
- `timestamps: true`.

## Food

Missing:

- Price minimum.
- Category enum.
- Name length.
- Description length.
- Image filename/URL validation.
- Availability flag.
- Timestamps.

Suggested constraints:

- `price: { type: Number, min: 0 }`
- `category: { enum: [...] }`
- `isAvailable: Boolean`
- `timestamps: true`

## Order

Missing:

- `userId` as ObjectId ref.
- Typed item subdocuments.
- Typed address subdocument.
- Quantity minimum.
- Amount minimum.
- Status enum.
- Payment status enum.
- Payment method enum.
- Provider IDs.
- Timestamps.

Suggested enums:

```text
status:
- Food Processing
- Out for delivery
- Delivered
- Cancelled

paymentStatus:
- pending
- paid
- failed
- refunded
- cod_pending
- cod_collected

paymentMethod:
- stripe
- cod
```

## Cart

Missing:

- Item ID validation.
- Quantity minimum/maximum.
- Cleanup of zero quantities.
- Existence check against food collection.

## 10. Suggested Production Improvements

## Priority 1: Protect Credentials and Access

- Move MongoDB URI to `MONGODB_URI`.
- Rotate exposed MongoDB credentials.
- Restrict MongoDB Atlas IP/network access.
- Use least-privilege database user.
- Add admin authentication before exposing order/customer data.

## Priority 2: Strengthen Schemas

- Replace broad `Object` and `Array` fields with subdocument schemas.
- Use `ObjectId` references for `order.userId` and cart food IDs.
- Add enums for status/payment fields.
- Add min/max validators for price, quantity, and amount.
- Add timestamps to all models.

## Priority 3: Add Indexes

Recommended baseline:

```js
users: { email: 1 } unique
orders: { userId: 1, date: -1 }
orders: { status: 1, date: -1 }
orders: { date: -1 }
foods: { category: 1 }
```

## Priority 4: Fix Order Integrity

- Backend should calculate item prices and totals from `food` documents.
- Store order item snapshots after server-side verification.
- Store Stripe session/payment intent IDs.
- Use payment webhooks to update payment state.
- Use transactions for order creation and cart clearing.

## Priority 5: Fix Cart Consistency

- Use atomic cart updates.
- Validate food item existence.
- Remove zero quantity entries.
- Consider a separate cart collection or typed embedded cart item array.

## Priority 6: Add Query Controls

- Add pagination to order list and user order history.
- Add server-side sorting.
- Add projections to avoid returning unnecessary fields.
- Use `.lean()` for read-only list queries.

## Priority 7: Improve Operational Data Model

- Add audit fields for admin actions.
- Add status history to orders.
- Add soft delete or availability field for food items instead of hard delete.
- Add data migration tooling.
- Add backup/restore policy.
- Add retention/archive strategy for old orders.

## Suggested Target Schema Direction

### User

```js
{
  name: String,
  email: { type: String, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ["customer", "admin"], default: "customer" }
}
```

with timestamps.

### Food

```js
{
  name: String,
  description: String,
  price: { type: Number, min: 0 },
  imageUrl: String,
  category: { type: String, enum: [...] },
  isAvailable: { type: Boolean, default: true }
}
```

with timestamps and category index.

### Cart

Either embedded:

```js
cartItems: [
  {
    foodId: { type: ObjectId, ref: "food" },
    quantity: { type: Number, min: 1 }
  }
]
```

or separate:

```js
{
  userId: { type: ObjectId, ref: "user", unique: true },
  items: [{ foodId, quantity }],
  updatedAt: Date
}
```

### Order

```js
{
  userId: { type: ObjectId, ref: "user", index: true },
  items: [
    {
      foodId: ObjectId,
      name: String,
      unitPrice: Number,
      quantity: Number,
      subtotal: Number
    }
  ],
  amount: Number,
  address: {
    firstName: String,
    lastName: String,
    email: String,
    street: String,
    city: String,
    state: String,
    zipcode: String,
    country: String,
    phone: String
  },
  status: { type: String, enum: [...] },
  paymentMethod: { type: String, enum: ["stripe", "cod"] },
  paymentStatus: { type: String, enum: [...] },
  stripeSessionId: String,
  stripePaymentIntentId: String
}
```

with timestamps and compound indexes.

## Final Assessment

The current database design is adequate for a small demo, but it lacks the constraints and query strategy expected from a production ordering system. The most important next steps are to secure the database connection, enforce schema shape, add indexes, stop trusting client pricing data, and make order/cart updates transactional or atomic.

