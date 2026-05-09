# Bug Report

Generated from static source review plus available local commands. No application code was modified.

## Audit Commands Run

| Area | Command | Result |
| --- | --- | --- |
| Frontend build | `npm run build` in `frontend` | Failed: `vite: command not found` because dependencies are not installed. |
| Admin build | `npm run build` in `admin` | Failed: `vite: command not found` because dependencies are not installed. |
| Frontend lint | `npm run lint` in `frontend` | Failed: `eslint: command not found` because dependencies are not installed. |
| Admin lint | `npm run lint` in `admin` | Failed: `eslint: command not found` because dependencies are not installed. |
| Backend syntax | `node --check` over backend `.js` files | Passed. |
| JSX syntax | Plain `node --check` over `.jsx` files | Not applicable: Node does not parse `.jsx` without Vite/Babel. |
| TypeScript | Searched project | No TypeScript files or `tsconfig` found. |

## Executive Summary

The project is structurally understandable, but several issues can cause runtime failures, broken production integration, invalid rendering, poor error recovery, and unexpected data mutation. The biggest functional risks are:

- Customer frontend API base URL appears to point at an admin Vercel deployment, not the Express API.
- Admin app uses `localhost:4000`, so it will not work when deployed without editing source.
- Stripe redirect URL is hard-coded to local development.
- Admin root route renders no page.
- Several async API calls have no `try/catch`, so network/API failures can crash flows or leave UI in stale state.
- Order creation trusts client-provided prices, amounts, items, and payment success parameters.
- Build and lint verification could not run because dependencies are missing from the working tree.

## 1. Runtime Errors

### BUG-001: Frontend likely calls the wrong backend URL

- Severity: Critical
- Files:
  - `frontend/src/Context/StoreContext.jsx:9`
- Evidence:
  - Customer app uses `https://restaurant-the-utopia-resort-admin-m7zvp0a5x.vercel.app` as the API base URL.
  - The name suggests this is an admin/frontend deployment, not the Express API.
- Impact:
  - Calls such as `/api/food/list`, `/api/cart/get`, and `/images/:image` may return HTML, 404s, or CORS errors instead of API JSON.
  - Initial food loading can fail and prevent the menu from rendering.
- Suggested direction:
  - Move API base URL to a frontend environment variable and point it to the deployed Express backend.

### BUG-002: Admin app only works against local backend

- Severity: High
- Files:
  - `admin/src/assets/assets.js:8`
- Evidence:
  - Admin API URL is hard-coded as `http://localhost:4000`.
- Impact:
  - A deployed admin app will call the user's local machine instead of production API.
  - Browser mixed-content/CORS issues are likely if the admin frontend is served over HTTPS.
- Suggested direction:
  - Use a Vite environment variable such as `VITE_API_URL`.

### BUG-003: Stripe success/cancel redirects are hard-coded to localhost

- Severity: High
- Files:
  - `backend/controllers/orderController.js:9`
  - `backend/controllers/orderController.js:47`
  - `backend/controllers/orderController.js:48`
- Evidence:
  - `frontend_URL = 'http://localhost:5173'`.
- Impact:
  - In production, successful Stripe payments redirect to a developer machine URL instead of the live frontend.
  - Users may pay but never reach the verification page.
- Suggested direction:
  - Use an environment variable for public frontend URL.

### BUG-004: Admin root path renders blank content

- Severity: Medium
- Files:
  - `admin/src/App.jsx:15-17`
- Evidence:
  - Routes are defined only for `/add`, `/list`, and `/orders`.
  - No route is defined for `/`.
- Impact:
  - Opening the admin app at its root displays only navbar/sidebar with no main page.
- Suggested direction:
  - Add a default route or redirect to `/add`, `/list`, or `/orders`.

### BUG-005: Food removal can throw when ID is invalid or item is already gone

- Severity: Medium
- Files:
  - `backend/controllers/foodController.js:42-45`
- Evidence:
  - `foodModel.findById(req.body.id)` can return `null`.
  - The next line reads `food.image`, which throws if `food` is null.
- Impact:
  - Invalid IDs or concurrent deletes result in generic API errors.
  - The API does not communicate whether the item was missing.
- Suggested direction:
  - Check for `food` before unlink/delete.

### BUG-006: Add food can throw when no file reaches backend

- Severity: Medium
- Files:
  - `backend/controllers/foodController.js:20`
- Evidence:
  - Controller reads `req.file.filename` without verifying `req.file`.
- Impact:
  - Malformed requests or field-name mismatches throw and return generic errors.
- Suggested direction:
  - Validate required file and request body before creating the model.

### BUG-007: Cart controller can throw if user document is missing

- Severity: Medium
- Files:
  - `backend/controllers/cartController.js:6-8`
  - `backend/controllers/cartController.js:25-27`
  - `backend/controllers/cartController.js:42-43`
- Evidence:
  - `userModel.findOne` / `findById` can return `null`.
  - Code immediately accesses `userData.cartData`.
- Impact:
  - Deleted users, invalid token payloads, or stale tokens cause generic cart errors.
- Suggested direction:
  - Validate user existence after auth.

### BUG-008: Removing a cart item can create zero or negative quantities in UI

- Severity: Medium
- Files:
  - `frontend/src/Context/StoreContext.jsx:28-31`
  - `backend/controllers/cartController.js:27-30`
- Evidence:
  - Frontend decrements without clamping or removing keys.
  - Backend decrements when value is greater than 0 but does not delete zero-count keys.
- Impact:
  - Cart state can retain `0` or negative quantities locally.
  - Cart badges/totals may become inconsistent after rapid clicks or stale state.
- Suggested direction:
  - Clamp values and delete item keys when quantity reaches zero.

### BUG-009: Cart total silently hides missing item errors

- Severity: Medium
- Files:
  - `frontend/src/Context/StoreContext.jsx:35-48`
- Evidence:
  - `getTotalCartAmount` catches all errors and ignores them.
  - If `food_list.find(...)` returns `undefined`, the error is swallowed.
- Impact:
  - Totals can become wrong without visible feedback.
  - Checkout amount can diverge from cart display.
- Suggested direction:
  - Handle missing products explicitly and avoid empty catch blocks.

### BUG-010: `PlaceOrder` mutates food item objects from context

- Severity: Medium
- Files:
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:37-41`
- Evidence:
  - `let itemInfo = item; itemInfo["quantity"] = ...`.
  - This mutates the object from `food_list` context instead of creating a copy.
- Impact:
  - Food list state gains transient `quantity` fields.
  - Future renders and order payloads can contain stale quantities.
- Suggested direction:
  - Copy item objects before adding order-specific fields.

### BUG-011: Async API calls frequently lack `try/catch`

- Severity: Medium
- Files:
  - `frontend/src/Context/StoreContext.jsx:16-58`
  - `frontend/src/components/LoginPopup/LoginPopup.jsx:33-45`
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:34-69`
  - `frontend/src/pages/Verify/Verify.jsx:15-23`
  - `frontend/src/pages/MyOrders/MyOrders.jsx:11-14`
  - `admin/src/pages/Add/Add.jsx:17-44`
  - `admin/src/pages/List/List.jsx:11-29`
  - `admin/src/pages/Orders/Orders.jsx:11-29`
- Impact:
  - Network failures, invalid JSON, CORS errors, or server errors can produce unhandled promise rejections.
  - UI may remain stuck, stale, or blank.
- Suggested direction:
  - Add `try/catch/finally`, loading state, and user-facing error messages.

### BUG-012: Verify page can run with missing query parameters

- Severity: Medium
- Files:
  - `frontend/src/pages/Verify/Verify.jsx:8-17`
  - `backend/controllers/orderController.js:116-129`
- Evidence:
  - `success` and `orderId` are read from URL without validation.
  - Backend passes `orderId` to `findByIdAndUpdate` / `findByIdAndDelete`.
- Impact:
  - Visiting `/verify` directly sends invalid verification requests.
  - Backend returns generic `Not Verified` responses.
- Suggested direction:
  - Validate query parameters before calling the API.

## 2. Build Errors

### BUILD-001: Frontend build cannot run in current workspace

- Severity: High
- Command:
  - `npm run build` in `frontend`
- Result:
  - `sh: vite: command not found`
- Cause:
  - Dependencies are not installed in `frontend/node_modules`.
- Impact:
  - Build verification is blocked.
- Suggested direction:
  - Install dependencies in a controlled step, then rerun build.

### BUILD-002: Admin build cannot run in current workspace

- Severity: High
- Command:
  - `npm run build` in `admin`
- Result:
  - `sh: vite: command not found`
- Cause:
  - Dependencies are not installed in `admin/node_modules`.
- Impact:
  - Build verification is blocked.

### BUILD-003: Lint cannot run in current workspace

- Severity: Medium
- Commands:
  - `npm run lint` in `frontend`
  - `npm run lint` in `admin`
- Result:
  - `sh: eslint: command not found`
- Impact:
  - Unused imports, missing hook dependencies, accessibility issues, and JSX problems could not be automatically verified.

## 3. TypeScript Errors

No TypeScript source files, `tsconfig`, or TypeScript compiler setup were found. There are no TypeScript errors to report because the project is JavaScript-only.

Risk:

- The app lacks static type coverage for API payloads, context values, order objects, cart objects, and Mongoose model shapes.

## 4. API Integration Issues

### API-001: Customer and admin use different API base URLs

- Severity: High
- Files:
  - `frontend/src/Context/StoreContext.jsx:9`
  - `admin/src/assets/assets.js:8`
- Impact:
  - Customer and admin apps can point to different backend environments.
  - Menu/order data can appear inconsistent across apps.

### API-002: Frontend sends auth token in a nonstandard header

- Severity: Low
- Files:
  - `frontend/src/Context/StoreContext.jsx:24`
  - `frontend/src/Context/StoreContext.jsx:31`
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:50`
  - `frontend/src/pages/MyOrders/MyOrders.jsx:13`
  - `backend/middleware/auth.js:4-8`
- Evidence:
  - Header format is `{ token }`, not `Authorization: Bearer ...`.
- Impact:
  - Harder to integrate with standard clients, proxies, middleware, and auth tooling.

### API-003: `loadCartData` takes inconsistent argument shapes

- Severity: Low
- Files:
  - `frontend/src/Context/StoreContext.jsx:56-58`
  - `frontend/src/Context/StoreContext.jsx:66`
  - `frontend/src/components/LoginPopup/LoginPopup.jsx:39`
- Evidence:
  - Function parameter is named `token`, but callers pass `{ token: value }`.
  - The function then sends `{ headers: token }`.
- Impact:
  - Works only because callers pass a header object, but the API is confusing and easy to misuse.

## 5. Broken Imports

No obvious broken relative imports were found by static path inspection. Build verification was blocked by missing dependencies, so this is not a complete proof.

Potential import/code-quality issues:

- `frontend/src/Context/StoreContext.jsx:2` imports `food_list` and then shadows it with state named `food_list`.
- `frontend/src/components/Navbar/Navbar.jsx:1` imports `useEffect` but does not use it.
- `frontend/src/components/FoodItem/FoodItem.jsx:1` imports `useState`; local `itemCount` state is declared but unused.
- `frontend/src/pages/Verify/Verify.jsx:7` destructures `setSearchParams` but does not use it.

## 6. Unused Files / Components

No clearly unused React page/component file was found. All page/component files are imported by app routes or parent components.

Likely unused or redundant assets/data:

- `frontend/src/assets/assets.js` exports a large static `food_list`, but the app fetches food items from the backend and stores them in context. This static list appears to be legacy/demo data.
- `frontend/public/vite.svg` and `admin/public/vite.svg` are default Vite assets and appear unused.
- `frontend/src/components/FoodItem/FoodItem.jsx` declares unused `itemCount`.

## 7. Memory Leaks

### MEM-001: Object URLs are not revoked in admin image preview

- Severity: Medium
- Files:
  - `admin/src/pages/Add/Add.jsx:61`
- Evidence:
  - `URL.createObjectURL(image)` is called during render.
  - There is no `URL.revokeObjectURL`.
- Impact:
  - Repeated image selection can leak browser memory during long admin sessions.
- Suggested direction:
  - Create preview URLs in state/effect and revoke them on cleanup/change.

### MEM-002: Async state updates can run after unmount

- Severity: Low
- Files:
  - `frontend/src/Context/StoreContext.jsx:61-70`
  - `frontend/src/pages/MyOrders/MyOrders.jsx:17-21`
  - `admin/src/pages/List/List.jsx:34-36`
  - `admin/src/pages/Orders/Orders.jsx:33-35`
- Evidence:
  - Effects start async requests but do not cancel or guard state updates.
- Impact:
  - React can warn about state updates after unmount in slow networks or route changes.

## 8. React Anti-Patterns

- Empty dependency arrays while using functions/values from component scope:
  - `frontend/src/Context/StoreContext.jsx:61-70`
  - `frontend/src/pages/Verify/Verify.jsx:25-27`
  - `admin/src/pages/List/List.jsx:34-36`
  - `admin/src/pages/Orders/Orders.jsx:33-35`
- Missing dependencies in `PlaceOrder` effect:
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:73-81` uses `navigate` and `getTotalCartAmount` but depends only on `token`.
- Using array `.map()` for side effects:
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:37-43`.
- Mutating context state objects:
  - `frontend/src/pages/PlaceOrder/PlaceOrder.jsx:39-40`.
- Using array index as React key:
  - `frontend/src/pages/Cart/Cart.jsx:21`
  - `frontend/src/pages/MyOrders/MyOrders.jsx:28`
  - `admin/src/pages/List/List.jsx:45`
  - `admin/src/pages/Orders/Orders.jsx:42`
  - `frontend/src/components/ExploreMenu/ExploreMenu.jsx:16`
- Clickable non-interactive elements:
  - `div`, `img`, `li`, `span`, and `p` elements are used as controls in multiple components.

## 9. Backend Logic Flaws

- Client controls order amount and item prices:
  - `backend/controllers/orderController.js:15-19`
  - `backend/controllers/orderController.js:24-32`
  - `backend/controllers/orderController.js:65-70`
- Stripe order is saved and cart is cleared before payment is confirmed:
  - `backend/controllers/orderController.js:21-22`
- Stripe payment verification trusts frontend redirect parameters:
  - `backend/controllers/orderController.js:116-129`
- COD orders are marked `payment: true`, which conflates paid orders with unpaid cash-on-delivery orders:
  - `backend/controllers/orderController.js:70`
- Admin endpoints have no authentication:
  - `backend/routes/foodRoute.js`
  - `backend/routes/orderRoute.js`
- User cart updates are read-modify-write operations and can lose updates under concurrent requests:
  - `backend/controllers/cartController.js:6-14`
  - `backend/controllers/cartController.js:25-30`
- No validation for order status enum:
  - `backend/controllers/orderController.js:105-109`
- No validation for object IDs before Mongoose calls.
- API returns HTTP 200 for most failures instead of appropriate status codes.

## 10. Async/Await Issues

- `await userData.cartData` is used on a plain object:
  - `backend/controllers/cartController.js:7`
  - `backend/controllers/cartController.js:26`
  - `backend/controllers/cartController.js:43`
- `fs.unlink` callback is not awaited and errors are ignored:
  - `backend/controllers/foodController.js:43`
- Frontend/admin API calls frequently lack `try/catch`.
- Effects call async helper functions without cancellation guards.
- Race condition risk exists in optimistic cart updates: rapid clicks can produce client/server divergence.

## 11. Broken Routes

- Admin `/` route is missing.
- Frontend protected pages are not route-guarded at the router level; `/myorders` renders empty content until token exists.
- `/verify` is publicly accessible and can be called manually.
- Backend root `/` exists and returns `API Working`, but no `/health` endpoint exists.

## 12. Hydration / Rendering Issues

This is a client-rendered Vite app, so server/client hydration mismatch is not applicable.

Rendering issues found:

- Invalid nested heading markup:
  - `frontend/src/components/ExploreMenu/ExploreMenu.jsx:11` renders `<h4>` inside `<h1>`.
- Invalid custom heading element:
  - `frontend/src/components/AppDownload/AppDownload.jsx:9` uses `<h10>`, which is not a valid HTML heading.
- Many image `alt` attributes are empty even when images act as controls.
- The login popup is rendered as an overlay but has no dialog semantics, focus management, or escape-key handling.

## 13. Accessibility Issues

- Clickable images/divs/lis/spans are not keyboard accessible.
- Form inputs rely on placeholders instead of associated `<label>` elements.
- Payment options are clickable `div`s, not radio buttons.
- Cart remove control is a clickable `<p>`, not a button.
- Category selection cards are clickable `div`s, not buttons.
- Login close icon is an image with `onClick`, not a button.
- Social/image buttons often have empty `alt`.
- The login popup lacks:
  - `role="dialog"`
  - `aria-modal`
  - focus trap
  - focus return
  - escape-to-close behavior
- The promo code form has no submit handler and no label.

## 14. Responsiveness Issues

Potential issues from CSS/static layout review:

- Navbar hides menu links under `750px`, but there is no mobile navigation replacement.
- Cart uses a six-column grid; small screens hide some columns but may still be hard to read.
- Orders/admin grids hide columns on smaller breakpoints, reducing context without alternate details.
- Place order form uses `min-width: 300px` on `.payment-option`, which can overflow very narrow screens.
- Header text is absolutely positioned over a background image and can become cramped on small screens.
- Admin sidebar shrinks text away below `900px`, but there is no tooltip/label alternative.

