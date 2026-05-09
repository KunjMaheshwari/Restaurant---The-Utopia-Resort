# Performance Report

Generated from source inspection and available package audit/build commands. No fixes were applied.

## Executive Summary

The app is small enough to work with simple patterns today, but several choices will degrade quickly with real traffic or larger datasets. The main risks are unpaginated database reads, inefficient cart calculations, read-modify-write cart updates, local-disk image serving, unnecessary frontend bundle weight, and missing caching/compression.

## Build and Measurement Limitations

- Frontend build could not run because `vite` is not installed in the current workspace.
- Admin build could not run because `vite` is not installed in the current workspace.
- No Lighthouse, bundle analyzer, or browser performance trace was run.
- No backend load test was run.
- Findings below are based on static code review.

## Frontend Performance Findings

### PERF-001: Static demo food data increases bundle size unnecessarily

- Severity: Medium
- File:
  - `frontend/src/assets/assets.js`
  - `frontend/src/Context/StoreContext.jsx:2`
- Evidence:
  - `assets.js` imports and exports many `food_*.png` images and a large `food_list`.
  - Runtime data is fetched from `GET /api/food/list`.
  - `StoreContext.jsx` imports `food_list` but shadows it with state.
- Impact:
  - Extra image imports and static data can increase JavaScript/module graph size.
  - Users may download assets not needed for the live backend-driven menu.
- Suggested direction:
  - Remove unused static `food_list` and unused food image imports if backend data is authoritative.

### PERF-002: Cart total calculation is O(cart items x food items)

- Severity: Medium
- File:
  - `frontend/src/Context/StoreContext.jsx:35-48`
- Evidence:
  - For each cart item, code performs `food_list.find(...)`.
- Impact:
  - Fine for small menus, but slows as menu/cart sizes grow.
- Suggested direction:
  - Build a memoized map of food item ID to item.

### PERF-003: Cart total is recalculated many times per render

- Severity: Low
- Files:
  - `frontend/src/pages/Cart/Cart.jsx`
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx`
  - `frontend/src/components/Navbar/Navbar.jsx`
- Evidence:
  - `getTotalCartAmount()` is called repeatedly in render.
- Impact:
  - Repeated work per render.
- Suggested direction:
  - Memoize derived cart totals.

### PERF-004: Context value changes force broad rerenders

- Severity: Medium
- File:
  - `frontend/src/Context/StoreContext.jsx:72-86`
- Evidence:
  - `contextValue` object and functions are recreated every render.
- Impact:
  - All context consumers rerender whenever provider state changes.
- Suggested direction:
  - Memoize context value and callbacks where useful.

### PERF-005: Optimistic cart writes issue one request per click

- Severity: Medium
- File:
  - `frontend/src/Context/StoreContext.jsx:16-32`
- Impact:
  - Rapid increments/decrements generate many network requests and database writes.
  - Client/server state can drift on request failures.
- Suggested direction:
  - Debounce/batch cart sync or submit cart state in fewer updates.

### PERF-006: Admin image preview creates object URLs during render

- Severity: Medium
- File:
  - `admin/src/pages/Add/Add.jsx:61`
- Impact:
  - Repeated render/selection can leak memory because object URLs are not revoked.
- Suggested direction:
  - Generate/revoke object URLs with effect cleanup.

## Backend Performance Findings

### PERF-007: Food list endpoint returns all records

- Severity: Medium
- Files:
  - `backend/controllers/foodController.js:5-8`
- Evidence:
  - `foodModel.find({})`.
- Impact:
  - Larger menus increase response size and render work.
- Suggested direction:
  - Add pagination, category filtering, projection, and caching.

### PERF-008: Admin order list endpoint returns all orders

- Severity: High
- Files:
  - `backend/controllers/orderController.js:83-87`
  - `admin/src/pages/Orders/Orders.jsx:11-16`
- Evidence:
  - Backend returns all orders.
  - Admin reverses the full list client-side.
- Impact:
  - Order dashboard becomes slow and memory-heavy as orders grow.
- Suggested direction:
  - Add pagination, sorting by `date`, and server-side filters/status tabs.

### PERF-009: User order endpoint returns all user orders

- Severity: Medium
- File:
  - `backend/controllers/orderController.js:95-98`
- Evidence:
  - `orderModel.find({ userId: req.body.userId })`.
- Impact:
  - Heavy response for long-term customers.
- Suggested direction:
  - Add pagination and sort by newest first.

### PERF-010: Missing indexes for common order queries

- Severity: Medium
- Files:
  - `backend/models/orderModel.js`
- Evidence:
  - No indexes are declared for `userId`, `date`, or `status`.
- Impact:
  - `find({ userId })`, admin date sorting, and status filtering will scan more data as the collection grows.
- Suggested direction:
  - Add indexes such as `{ userId: 1, date: -1 }` and `{ status: 1, date: -1 }`.

### PERF-011: Cart updates are read-modify-write document updates

- Severity: Medium
- Files:
  - `backend/controllers/cartController.js:4-15`
  - `backend/controllers/cartController.js:23-31`
- Evidence:
  - Controller loads full user, mutates cart object, then writes it back.
- Impact:
  - Concurrent updates can overwrite each other.
  - Full cart object grows inside user document.
- Suggested direction:
  - Use atomic MongoDB updates on specific cart keys or model cart as separate collection/items.

### PERF-012: Local disk image serving has scaling limits

- Severity: Medium
- Files:
  - `backend/server.js:25`
  - `backend/routes/foodRoute.js:8-15`
- Evidence:
  - Uploaded images are stored in `backend/uploads` and served with `express.static`.
- Impact:
  - Does not work reliably on many serverless hosts.
  - Horizontal scaling creates inconsistent file availability.
  - No CDN/image optimization layer.
- Suggested direction:
  - Use object storage/CDN and store image URLs in MongoDB.

### PERF-013: No compression or explicit cache strategy

- Severity: Low
- File:
  - `backend/server.js`
- Missing:
  - Response compression.
  - Static image cache headers strategy.
  - ETags/cache-control for API/static resources beyond defaults.
- Impact:
  - Larger payloads and repeated image downloads.

### PERF-014: Mongoose queries do not use `lean()` for read-only endpoints

- Severity: Low
- Files:
  - `backend/controllers/foodController.js:7`
  - `backend/controllers/orderController.js:86`
  - `backend/controllers/orderController.js:97`
- Impact:
  - Mongoose document hydration adds overhead when plain JSON is sufficient.
- Suggested direction:
  - Use `.lean()` for read-only list responses.

## Database / Query Inefficiencies

- `foodModel.find({})` has no pagination/projection.
- `orderModel.find({})` has no pagination/projection/sort.
- `orderModel.find({ userId })` has no index and no pagination.
- Cart data stored inside `user.cartData` can grow without structure or indexes.
- `userId` in `orderModel` is a `String`, not `ObjectId`, which limits type consistency and relation tooling.
- No compound indexes for common admin/user access patterns.

## Network and API Efficiency

- Customer app fetches the full food list on every initial load.
- Admin app refetches all orders after every status change.
- Admin app refetches the full food list after each item deletion.
- Cart writes are immediate per click.
- No request retry/backoff strategy.
- No stale-while-revalidate or client-side cache layer.

## Rendering and Responsiveness Performance

- Large food grids render all items at once; no virtualization or pagination.
- Order lists render all orders at once in admin and user views.
- Multiple components use index keys, which can cause unnecessary remounts when list order changes.
- Images do not specify lazy loading.
- Images are not served in responsive sizes.
- Header background and many PNG assets are loaded as static images without optimization hints.

## Accessibility and Responsive Performance Notes

Accessibility issues also affect practical performance:

- Clickable non-button elements require extra user effort and do not support keyboard activation.
- Missing labels reduce form usability.
- Mobile navbar hides links without a replacement menu, increasing navigation friction.
- Dense grid layouts may require horizontal scanning on smaller screens.

## Production Readiness Gaps Affecting Performance

- No CDN or object storage for images.
- No API pagination.
- No database indexing strategy.
- No caching strategy.
- No compression middleware.
- No bundle analysis.
- No performance budgets.
- No CI build/lint/test pipeline.

## Recommended Performance Priority List

1. Install dependencies and run actual production builds.
2. Remove unused static food data/assets from the frontend bundle.
3. Add pagination/sorting/indexes for orders.
4. Move image storage to CDN/object storage.
5. Calculate and memoize cart totals efficiently.
6. Batch or atomically update cart data.
7. Add backend compression and cache headers.
8. Add lazy loading and responsive image handling.
9. Add bundle analysis and Lighthouse checks to CI.

