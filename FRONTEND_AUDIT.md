# Frontend Audit

This audit covers the customer-facing React app in `frontend/`. It does not include the separate admin app except where frontend architecture patterns overlap. No application code was modified.

## Executive Summary

The frontend is a Vite + React single-page app with simple routing and a central `StoreContext` for food data, cart state, auth token, currency, delivery charge, and API helpers. The structure is understandable and small, but it is not production-grade yet.

The main frontend risks are:

- API base URL is hard-coded and likely points to the wrong deployed service.
- No route-level protection for authenticated pages.
- No loading states for initial food load, cart sync, login, order placement, verification, or order history.
- No error boundaries or robust async error handling.
- Context state and helper functions cause broad rerenders.
- Several UI controls are non-semantic clickable images/divs/spans.
- Mobile navigation disappears below `750px`.
- SEO is minimal because this is a client-only SPA with generic Vite defaults.
- Forms rely mostly on browser `required` attributes and backend generic errors.

## 1. Component Hierarchy

```text
main.jsx
└── BrowserRouter
    └── StoreContextProvider
        └── App
            ├── ToastContainer
            ├── LoginPopup            (conditional)
            ├── div.app
            │   ├── Navbar
            │   └── Routes
            │       ├── /          -> Home
            │       │                ├── Header
            │       │                ├── ExploreMenu
            │       │                ├── FoodDisplay
            │       │                │   └── FoodItem[]
            │       │                └── AppDownload
            │       ├── /cart      -> Cart
            │       ├── /order     -> PlaceOrder
            │       ├── /myorders  -> MyOrders
            │       └── /verify    -> Verify
            └── Footer
```

### Route Ownership

| Route | Component | Main Responsibility |
| --- | --- | --- |
| `/` | `Home` | Owns selected category state and composes homepage sections. |
| `/cart` | `Cart` | Displays cart items/totals and checkout navigation. |
| `/order` | `PlaceOrder` | Collects delivery data, builds order payload, starts COD/Stripe flow. |
| `/myorders` | `MyOrders` | Fetches and renders authenticated user order history. |
| `/verify` | `Verify` | Reads Stripe redirect query params and calls payment verification API. |

## 2. Reusable Components

### Good Reuse

- `Navbar`: shared top navigation and auth/cart entry point.
- `Footer`: shared site footer.
- `FoodItem`: reusable card for each menu item.
- `FoodDisplay`: reusable list/grid wrapper around `FoodItem`.
- `LoginPopup`: central auth modal for login and registration.

### Components That Are Reusable In Name But Coupled In Practice

- `FoodItem` depends directly on `StoreContext` for cart operations and URL construction. This makes it hard to reuse outside this app or test in isolation.
- `FoodDisplay` directly consumes `food_list` from context and filters inside render. It is tightly coupled to the global menu model.
- `Navbar` owns local selected menu state even though route state already exists; active nav can drift from the actual current route.
- `LoginPopup` handles UI, form state, API calls, auth persistence, cart loading, and toast display in one component.
- `PlaceOrder` handles form state, cart-to-order mapping, payment mode, API submission, navigation, and toast display in one large component.

### Production-Grade Improvements

- Split API calls into a dedicated client/service layer.
- Make presentational components accept props and callbacks instead of reading global context directly where possible.
- Extract reusable form field, modal, cart summary, payment option, and order item components.
- Introduce route guards for authenticated pages.

## 3. State Management Flow

### Global State

`StoreContextProvider` owns:

- `url`: hard-coded API base URL.
- `food_list`: backend food items.
- `cartItems`: object keyed by food item ID.
- `token`: JWT loaded from local storage or login/register response.
- `currency`: display currency.
- `deliveryCharge`: fixed delivery charge.

### Global Actions

- `addToCart(itemId)`
- `removeFromCart(itemId)`
- `getTotalCartAmount()`
- `fetchFoodList()`
- `loadCartData(token)`
- `setToken`
- `setCartItems`

### Initial Load Flow

1. `StoreContextProvider` mounts.
2. `fetchFoodList()` calls `GET /api/food/list`.
3. If `localStorage.token` exists, the provider sets `token`.
4. It calls `loadCartData({ token })`.
5. Context consumers render based on loaded food/cart state.

### Login Flow

1. `LoginPopup` posts to `/api/user/login` or `/api/user/register`.
2. On success, it stores the token in context and `localStorage`.
3. It calls `loadCartData({ token })`.
4. It closes the popup.

### Cart Flow

1. `FoodItem` calls `addToCart` / `removeFromCart`.
2. Context updates local `cartItems` optimistically.
3. If authenticated, it posts to cart API.

### State Management Issues

- `StoreContext` is doing too much: config, auth, menu data, cart data, API calls, derived totals.
- Context value is recreated every render, causing all consumers to rerender.
- `addToCart` and `removeFromCart` use optimistic updates without rollback on API failure.
- `getTotalCartAmount` catches and ignores errors.
- Token persistence is coupled directly to `localStorage`.
- `loadCartData` accepts a confusing header-shaped argument rather than a plain token.
- Cart state is not normalized beyond the quantity object.

### Production-Grade Improvements

- Split context into smaller providers:
  - `AuthProvider`
  - `CartProvider`
  - `MenuProvider`
  - `ConfigProvider` or environment config module
- Memoize context values with `useMemo`.
- Memoize callbacks with `useCallback` where consumers depend on reference stability.
- Add a derived `foodById` map.
- Add request status state:
  - `isFoodLoading`
  - `isCartSyncing`
  - `isLoggingIn`
  - `isPlacingOrder`
  - `orderFetchError`
- Consider React Query/SWR for server state if the app grows.

## 4. Rendering Optimization Issues

### Current Issues

- Every context update can rerender every context consumer because the provider creates a new `contextValue` object each render.
- `getTotalCartAmount()` loops through cart items and performs `food_list.find()` for each item.
- Cart totals are called repeatedly in render in `Navbar`, `Cart`, and `PlaceOrder`.
- Food grid renders all food items at once.
- Order list renders all orders at once.
- Components use array index keys in several lists.
- Static `food_list` and many `food_*.png` imports are bundled even though runtime food data comes from the backend.
- `FoodItem` has hover scale animation on every card, which can cause layout/compositing overhead on low-end devices.
- `LoginPopup` mounting/unmounting at the app root can rerender broad UI if state changes frequently.

### Specific Examples

- `frontend/src/Context/StoreContext.jsx`: `contextValue` is not memoized.
- `frontend/src/Context/StoreContext.jsx`: `getTotalCartAmount` uses repeated `find`.
- `frontend/src/pages/PlaceOrder/PlaceOrder.jsx`: `getTotalCartAmount()` is called multiple times in one render.
- `frontend/src/assets/assets.js`: static food image/data imports are likely unnecessary.

### Production-Grade Improvements

- Create `foodById` with `useMemo`.
- Create `cartTotal` with `useMemo`.
- Avoid repeated derived function calls in JSX.
- Use stable keys like `_id`, not `index`.
- Add pagination or lazy rendering for food/order lists if data grows.
- Remove unused demo data/assets from production bundle.
- Use `loading="lazy"` for non-critical images.
- Consider route-level code splitting with `React.lazy`.

## 5. Large Component Refactoring Suggestions

### `StoreContextProvider`

Current responsibilities:

- Config
- Food fetching
- Cart state
- Cart API sync
- Token state
- Local storage hydration
- Derived totals

Refactor into:

- `api/client.js`: Axios instance with base URL and interceptors.
- `auth/AuthProvider.jsx`: token, login/logout persistence.
- `menu/MenuProvider.jsx`: food list and categories.
- `cart/CartProvider.jsx`: cart items, totals, cart API sync.
- `config.js`: environment-driven API URL, currency, delivery charge.

### `PlaceOrder`

Current responsibilities:

- Delivery form state.
- Payment method state.
- Order item construction.
- COD and Stripe API calls.
- Auth/cart guard.
- Toasts and navigation.

Refactor into:

- `DeliveryForm`
- `PaymentMethodSelector`
- `CartSummary`
- `usePlaceOrder`
- `buildOrderItems` utility

### `LoginPopup`

Current responsibilities:

- Modal shell.
- Login/register mode.
- Form state.
- API request.
- Token persistence.
- Cart loading.
- Toasts.

Refactor into:

- `Modal`
- `AuthForm`
- `useAuth`
- `authApi.login/register`

### `Cart`

Current responsibilities:

- Table display.
- Cart item row rendering.
- Promo code UI.
- Cart summary.
- Checkout navigation.

Refactor into:

- `CartItemRow`
- `CartSummary`
- `PromoCodeForm`
- `EmptyCartState`

### `MyOrders`

Current responsibilities:

- Fetching order history.
- Rendering all order rows.
- Manual refresh.

Refactor into:

- `useOrders`
- `OrderCard`
- Empty/loading/error states.

## 6. UI/UX Inconsistencies

- Navbar links mix `Link` and raw anchor links.
- Navbar active state is manual local state, not route-aware.
- Search icon is displayed but has no functionality.
- Promo code input exists but has no functionality.
- Header "View Menu" button has no click behavior.
- App download section says "Coming Soon" but still shows app store buttons.
- Payment options look like radio choices but are clickable `div`s.
- Cart remove action is a lowercase `x` in a paragraph rather than a clear button.
- The login modal close control is an image rather than an accessible button.
- Some cards use 15px radii while buttons use 4px or 50px; the visual language is inconsistent.
- `ExploreMenu` contains a PDF link inside an invalid nested heading.
- Empty states are missing for:
  - No food found in category.
  - Empty cart.
  - No orders.
  - Failed API calls.
- There is no skeleton/loading feedback during slow requests.

## 7. Accessibility Issues

### Semantic Control Problems

- Clickable images:
  - Add/remove cart controls in `FoodItem`.
  - Login modal close icon.
- Clickable non-buttons:
  - Category cards use `div`.
  - Payment options use `div`.
  - Profile dropdown actions use `li`.
  - Cart remove uses `p`.
  - Login/register mode switch uses `span`.

These controls are not keyboard accessible by default and do not announce their purpose to assistive technology.

### Forms

- Inputs rely on placeholders instead of visible labels.
- Login email input is not marked `required`.
- Terms checkbox has no associated `<label>`.
- Payment choice should use radio inputs or an equivalent ARIA radio group.
- Promo code input has no label and no real form handling.

### Modal

`LoginPopup` lacks:

- `role="dialog"`
- `aria-modal="true"`
- Accessible title binding.
- Focus trap.
- Escape key handling.
- Focus return to the opener.

### Images

- Many decorative and functional images have empty `alt`.
- Functional images need accessible names if kept as controls.
- Decorative images should remain empty but should not be clickable controls.

### Headings and HTML Validity

- `ExploreMenu` nests `<h4>` inside `<h1>`.
- `AppDownload` uses invalid `<h10>`.
- Heading order should be meaningful and valid.

### Production-Grade Improvements

- Use native `<button>`, `<a>`, `<input>`, and `<label>` elements.
- Add visible labels or accessible labels for every input.
- Implement an accessible modal primitive.
- Add keyboard/focus styles.
- Use semantic landmarks: `header`, `nav`, `main`, `footer`.
- Test with keyboard-only navigation and a screen reader.

## 8. Mobile Responsiveness Issues

### Current Responsive Behavior

- `.app` width changes from `80%` to `90%` under `1050px`.
- Navbar menu hides under `750px`.
- Header copy hides paragraph under `750px`.
- Cart bottom stacks under `750px`.
- Place order columns stack under `700px`.
- My orders grid collapses under `900px`.
- Footer stacks under `750px`.

### Issues

- Mobile navbar removes menu links without a hamburger/menu alternative.
- Header uses `height: 34vw` and background-size `contain`; on some viewports this can create awkward empty areas or cramped hero text.
- Header copy uses absolute positioning and viewport-based font sizes.
- Menu category list scrolls horizontally but has hidden scrollbar, reducing discoverability.
- Cart table remains a grid-like table on small screens; item rows may be hard to scan.
- My orders cards use dense grid columns and very small text at mobile breakpoints.
- Payment option has `min-width: 300px`, which can overflow very narrow devices.
- Login modal uses `width: max(23vw,330px)`, which may overflow small screens with padding.
- Footer logo has inline fixed dimensions.

### Production-Grade Improvements

- Add a real mobile navigation pattern.
- Convert cart/order rows into card layouts on mobile.
- Use `max-width: 100%` and viewport-safe modal sizing.
- Avoid hiding all navigation without replacement.
- Add touch target sizing of at least 44x44px.
- Test at 320px, 375px, 390px, 768px, 1024px, and desktop widths.

## 9. SEO Issues

### Current Limitations

- The app is a client-side SPA with no server-side rendering or static prerendering.
- No route-specific metadata.
- No structured data for restaurant/menu.
- No canonical URLs.
- No Open Graph/Twitter metadata visible in app code.
- Food items are rendered after client-side API fetch, so crawlers may not see menu content reliably.
- Images lack meaningful alt text.
- Heading structure is invalid in places.
- The Vite default files may still contain generic metadata unless `index.html` was customized.

### Production-Grade Improvements

- Customize `frontend/index.html` title, description, favicon, and social metadata.
- Add route-aware document title/meta management with `react-helmet-async` or equivalent.
- Add Restaurant/Menu schema.org structured data.
- Add semantic heading hierarchy.
- Add crawlable menu pages if SEO matters.
- Consider SSR/SSG framework if organic search is important.
- Add sitemap and robots.txt.

## 10. Tailwind / CSS Optimization Suggestions

The project does not use Tailwind. It uses plain CSS files scoped by folder naming conventions.

### CSS Issues

- Repeated colors:
  - `#FF4C24`
  - `tomato`
  - `#49557E`
  - `#747474`
  - `#808080`
- Repeated button styles across components.
- Repeated card, grid, gap, and form input patterns.
- Global selector `*` applies font and scroll behavior everywhere.
- Inline styles exist in `Footer.jsx`.
- CSS uses inconsistent units and casing.
- Several media breakpoints are component-specific and not centralized.
- Some CSS class names are tied to layout rather than reusable design tokens.

### Plain CSS Improvements

- Introduce CSS custom properties:
  - colors
  - spacing
  - radii
  - shadows
  - breakpoints
- Create reusable utility classes or shared component classes for:
  - buttons
  - inputs
  - cards
  - page sections
  - grids
  - loading states
- Move inline styles from JSX into CSS.
- Add focus-visible styles.
- Use consistent breakpoints.
- Add reduced-motion handling:
  - `@media (prefers-reduced-motion: reduce)`.

### Tailwind Option

If migrating to Tailwind:

- Define design tokens in `tailwind.config`.
- Replace repeated CSS with utility classes and component abstractions.
- Keep complex responsive layouts readable by extracting components.
- Avoid mixing Tailwind and current CSS indefinitely.

## 11. Loading State Handling

### Missing Loading States

- Initial food list load.
- Cart hydration after token load.
- Login/register submission.
- Add/remove cart API sync.
- Order placement.
- Stripe verification.
- My orders fetch.
- Track order refresh.

### Current User Impact

- Empty screens or stale data can appear while requests are in flight.
- Buttons can be clicked repeatedly during submissions.
- Users receive generic toast errors or no feedback on network failures.

### Production-Grade Improvements

- Add explicit request status for every async flow.
- Disable submit buttons while pending.
- Show skeletons for food grid and orders.
- Show empty states separately from loading states.
- Add retry actions for failed fetches.
- Prevent duplicate order submissions.

## 12. Error Boundary Handling

### Current State

- No React error boundary is present.
- Async errors are often uncaught.
- Rendering errors in any component can blank the app.

### Production-Grade Improvements

- Add a top-level error boundary around routes.
- Add route-level error boundaries for checkout/order pages.
- Log frontend exceptions to a monitoring tool.
- Show user-friendly fallback screens.
- Separate error UI from toast-only feedback.

## 13. Form Validation Quality

### Login/Register

- Browser validation is minimal.
- Email field is not required in JSX.
- Password only receives backend length validation.
- No confirm password field.
- No password strength feedback.
- Terms checkbox is required but not linked to real terms/privacy pages.

### Checkout

- Fields are required, but validation is shallow.
- Phone number has no format validation.
- Zip code has no country-specific validation.
- Address fields accept any strings.
- Email is syntactically checked by browser only.
- No client-side validation summary.
- No server-side validation feedback mapping to fields.

### Promo Code

- Input and button exist, but there is no validation or behavior.

### Production-Grade Improvements

- Use a form library or structured validation approach.
- Define schemas for login, registration, and checkout.
- Show inline field errors.
- Validate phone/zip formats reasonably.
- Prevent duplicate submissions.
- Preserve form state on recoverable errors.

## 14. API Calling Patterns

### Current Pattern

- Axios is imported directly in components and context.
- API URL is hard-coded in context.
- Auth token is sent manually per request.
- Most requests do not have `try/catch`.
- No central response/error handling.
- No request cancellation.
- No retry/backoff.
- No request deduplication or caching.

### Problems

- Repeated endpoint construction across files.
- Hard to change auth header strategy.
- Hard to add global error handling or telemetry.
- Components mix UI and networking.
- Request failures can create unhandled promise rejections.

### Production-Grade Improvements

- Create an API client module:
  - base URL from `import.meta.env.VITE_API_URL`
  - token injection
  - timeout
  - response normalization
  - central error handling
- Create endpoint modules:
  - `authApi`
  - `foodApi`
  - `cartApi`
  - `orderApi`
- Consider React Query/SWR for:
  - food list
  - order history
  - cart hydration
  - retries
  - loading/error states
  - cache invalidation

## 15. Routing / Navigation Issues

### Current Routes

- `/`
- `/cart`
- `/order`
- `/myorders`
- `/verify`

### Issues

- No `404` fallback route.
- `/order` guard runs inside component effect, not at routing level.
- `/myorders` is not guarded and renders empty while logged out.
- `/verify` can be visited directly with missing/forged params.
- Navbar active state is local and not based on current route/hash.
- Anchor links for homepage sections can be clicked from non-home routes and may not work as expected.
- Footer is always visible, including checkout and verification flows where a tighter flow may be preferable.
- Search icon has no route/action.
- Header "View Menu" does not navigate or scroll.

### Production-Grade Improvements

- Add `ProtectedRoute` for authenticated routes.
- Add `NotFound` route.
- Validate `/verify` query params before API calls.
- Use `NavLink` or `useLocation` for route-aware active nav.
- Handle hash navigation consistently.
- Add redirect behavior for logged-out users with return URL.
- Consider checkout-specific layout without unrelated navigation distractions.

## Production-Grade Improvement Checklist

### Architecture

- Split global context into focused providers or adopt a server-state library.
- Move API and config into dedicated modules.
- Create route guards and route-level layouts.
- Add error boundaries.
- Add loading/error/empty states.

### Performance

- Memoize derived cart totals and context values.
- Remove unused static food data/assets.
- Use stable list keys.
- Lazy-load non-critical images.
- Consider route-level code splitting.
- Add bundle analysis to CI.

### UX

- Implement mobile navigation.
- Add real search or remove the icon.
- Add actual promo code behavior or remove the UI.
- Add empty states for cart, menu filters, and orders.
- Add disabled/pending states for buttons.

### Accessibility

- Replace clickable non-semantic elements with buttons/links/inputs.
- Add labels to forms.
- Implement accessible modal behavior.
- Fix invalid headings.
- Add focus-visible styles.
- Test keyboard-only navigation.

### SEO

- Customize `index.html`.
- Add route metadata.
- Add structured restaurant/menu data.
- Improve alt text and heading hierarchy.
- Consider SSR/SSG if search visibility is a priority.

### Reliability

- Add `try/catch` around every API call.
- Add request timeout and cancellation handling.
- Prevent duplicate order submissions.
- Validate checkout form robustly.
- Handle network/offline states.

