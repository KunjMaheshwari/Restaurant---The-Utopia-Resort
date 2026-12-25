# Asset Replacement Guide — The Utopia Resort & Restaurant

> **Important:** Current imagery under `frontend/public/assets/` is curated preview/temporary photography for prototype review. Replace each file below with approved, high-resolution resort photography before switching off `PROTOTYPE_MODE`.

## How to Replace an Asset

1. Export the approved photograph in **WebP** (preferred) or optimized JPEG at the recommended resolution below.
2. Keep the **exact same file path and filename** under `frontend/public/assets/` (no code changes required).
3. Keep file sizes under **250 KB** for hero images and **120 KB** for cards/gallery tiles to preserve fast Core Web Vitals.
4. For dynamic menu and gallery images uploaded through the Admin Console, use the built-in Supabase Storage (`utopia-media` bucket) uploader (JPEG/PNG/WebP, max 5 MB).

## Asset Inventory & Recommended Specifications

| File Path | Intended Subject | Aspect Ratio | Recommended Size | Current Size |
|---|---|---|---|---|
| `frontend/public/assets/branding/favicon.png` | Utopia Resort emblem / favicon | `1:1` | `128×128 px` | `1.8K` |
| `frontend/public/assets/resort/resort-grounds-1.webp` | Hero / primary resort exterior & grounds | `16:10` / `4:3` | `1600×1000 px` | `128K` |
| `frontend/public/assets/resort/resort-grounds-2.webp` | Courtyard / secondary architectural view | `4:3` | `1200×900 px` | `49K` |
| `frontend/public/assets/resort/resort-grounds-3.webp` | Resort pathway / lawn perspective | `4:3` | `1200×900 px` | `35K` |
| `frontend/public/assets/rooms/suite-room.jpg` | Suite Room interior | `4:3` | `1200×900 px` | `94K` |
| `frontend/public/assets/rooms/premier-room.jpg` | Premier Room interior | `4:3` | `1200×900 px` | `95K` |
| `frontend/public/assets/rooms/cottage-family-room.jpg` | Cottage Family Room interior | `4:3` | `1200×900 px` | `99K` |
| `frontend/public/assets/rooms/deluxe-room.jpg` | Deluxe Room interior | `4:3` | `1200×900 px` | `112K` |
| `frontend/public/assets/rooms/interconnected-room.jpg` | Interconnected Room interior | `4:3` | `1200×900 px` | `110K` |
| `frontend/public/assets/rooms/room-interior-1.webp` | Supplemental room detail | `4:3` | `1000×750 px` | `39K` |
| `frontend/public/assets/rooms/room-interior-2.webp` | Supplemental room detail | `4:3` | `1000×750 px` | `18K` |
| `frontend/public/assets/rooms/room-interior-3.webp` | Supplemental room detail | `4:3` | `1000×750 px` | `34K` |
| `frontend/public/assets/restaurant/restaurant-interior.webp` | Pure veg restaurant main dining hall | `4:3` | `1200×900 px` | `41K` |
| `frontend/public/assets/restaurant/restaurant-dining-1.webp` | Dining seating / table setting | `4:3` | `1000×750 px` | `28K` |
| `frontend/public/assets/restaurant/restaurant-dining-2.webp` | Dining ambiance detail | `4:3` | `1000×750 px` | `45K` |
| `frontend/public/assets/food/pure-veg-dish-1.webp` | Featured vegetarian dish 1 | `1:1` / `4:3` | `800×600 px` | `62K` |
| `frontend/public/assets/food/pure-veg-dish-2.jpg` | Featured vegetarian dish 2 | `1:1` / `4:3` | `800×600 px` | `66K` |
| `frontend/public/assets/food/pure-veg-dish-3.webp` | Featured vegetarian dish 3 | `1:1` / `4:3` | `800×600 px` | `43K` |
| `frontend/public/assets/food/pure-veg-dish-4.webp` | Featured vegetarian dish 4 | `1:1` / `4:3` | `800×600 px` | `58K` |
| `frontend/public/assets/pool/resort-pool.webp` | Swimming pool sanctuary | `16:10` | `1400×875 px` | `45K` |
| `frontend/public/assets/wedding/wedding-ceremony.webp` | Wedding ceremony setup | `4:3` | `1200×900 px` | `66K` |
| `frontend/public/assets/wedding/wedding-decor.webp` | Evening celebration decor | `4:3` | `1200×900 px` | `93K` |
| `frontend/public/assets/wedding/wedding-venue.webp` | Lawn / Mahal venue overview | `16:10` | `1400×875 px` | `85K` |
| `frontend/public/assets/banquet/wedding-banquet.webp` | Banquet / conference hall | `4:3` | `1200×900 px` | `73K` |
| `frontend/public/assets/gallery/gallery-courtyard.webp` | Courtyard gallery highlight | `4:3` | `1200×900 px` | `84K` |
| `frontend/public/assets/gallery/gallery-evening.webp` | Evening lighting gallery highlight | `4:3` | `1200×900 px` | `29K` |
