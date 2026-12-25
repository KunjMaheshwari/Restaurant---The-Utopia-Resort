# Management Approval Checklist — The Utopia Resort & Restaurant

**Status Legend:** `Pending Approval` · `Sample / Prototype` · `Configured (Verification Pending)`

> Do **not** disable `PROTOTYPE_MODE` until every item below is reviewed, supplied, and signed off by resort management. Approval owners are intentionally left blank for management assignment.

## A. Branding & Design
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Logo & Favicon | Approved high-res emblem/logo (transparent PNG/SVG) | Replace small header/footer logo & favicon | Sample / Prototype | *TBD by Management* |
| Visual Identity | Sign-off on Cormorant Garamond + Manrope & palette | Finalize brand guidelines | Ready for Review | *TBD by Management* |
| Photography | Official resort photography per `docs/ASSET_REPLACEMENT_GUIDE.md` | Replace all temporary/preview images | Pending Approval | *TBD by Management* |

## B. Accommodation
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Room Categories | Confirm the 5 categories (`Suite`, `Premier`, `Cottage Family`, `Deluxe`, `Interconnected`) | Ensure accurate catalog | Sample / Prototype | *TBD by Management* |
| Room Descriptions & Sizes | Approved copy, exact sq. ft., bed configs, max adults/children | Prevent misleading guest info | Pending Approval | *TBD by Management* |
| Amenities | Final verified per-room & property-wide amenities list | Accurate guest expectations | Sample / Prototype | *TBD by Management* |
| Live Pricing & Taxes | Seasonal/base tariffs & GST percentages | Enable real booking quotes | Pending Approval | *TBD by Management* |
| Actual Room Inventory | Room count per category & availability rules | Move from enquiry to live inventory | Pending Approval | *TBD by Management* |

## C. Restaurant
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Restaurant Name & Story | Confirm `Utopia Pure Vegetarian Restaurant` & final bio | Brand accuracy | Sample / Prototype | *TBD by Management* |
| Menu & Pricing | Approved categories, dish names, descriptions, prices, dietary tags | Populate live PostgreSQL menu | Pending Approval | *TBD by Management* |
| Operating Hours | Dine-in, takeaway, breakfast, & room-service hours | Accurate customer display | Pending Approval | *TBD by Management* |
| Delivery Policy | Delivery charge, minimum order, service radius | Server-side checkout totals | Sample / Prototype | *TBD by Management* |

## D. Weddings & Events
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Venue Details & Capacities | Exact hall/lawn names, seated/floating capacities | Accurate event enquiries | Pending Approval | *TBD by Management* |
| Event Packages | Approved offerings & optional pricing guidance | Sales desk consistency | Pending Approval | *TBD by Management* |

## E. Contact Information
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Official Address | Verified street address, city, district, PIN, Google Maps link | Replace prototype placeholder | Sample / Prototype | *TBD by Management* |
| Phone & WhatsApp | Verified reception, reservations & WhatsApp numbers | Enable live call/chat links | Sample / Prototype | *TBD by Management* |
| Official Emails | Verified reservations, dining, events & support emails | Contact page & notifications | Sample / Prototype | *TBD by Management* |
| Social Profiles | Official Instagram / Facebook / YouTube URLs | Footer links | Pending Approval | *TBD by Management* |

## F. Business Policies
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Booking & Reservation Policy | Check-in/out times, ID requirements, confirmation SLA | Legal & guest clarity | Pending Approval | *TBD by Management* |
| Cancellation & Refund Policy | Windows, fees, refund timelines | Required before taking payments | Pending Approval | *TBD by Management* |
| Privacy Policy & Terms | Data usage, OTP/email handling, governing jurisdiction | Compliance before launch | Pending Approval | *TBD by Management* |

## G. Payment Operations
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Official UPI QR & Merchant | Verified bank/merchant QR image & reconciliation owner | Replace demo UPI QR placeholder | Pending Approval | *TBD by Management* |
| Payment Gateway (Optional) | Written approval if online card payments are wanted later | Currently disabled in Prototype Mode | Pending Approval | *TBD by Management* |

## H. Admin Responsibilities
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Authorized Admin Emails | Final list of staff emails to provision in `admin_users` | Role-based access control | 1 admin seeded | *TBD by Management* |
| Daily Operations SOP | Assign owners for orders, UTR checks, bookings, reservations | Timely guest response | Pending Approval | *TBD by Management* |

## I. Technical & Deployment Approval
| Item | Required Information | Why Needed | Current Status | Approval Owner |
|---|---|---|---|---|
| Resend Domain Verification | Verify sender domain in Resend Dashboard & update Supabase SMTP | Reliable OTP & transactional emails | Configured (Verification Pending) | *TBD by Management* |
| Vercel Env Audit | Confirm `VITE_SUPABASE_URL` is bare origin on both Vercel projects | Prevent `PGRST125` URL errors | Pending Verification | *TBD by Management* |
| Live OTP End-to-End QA | Test one live 8-digit OTP login on Customer & Admin URLs | Sign off auth before launch | Paused (Rate Limit) | *TBD by Management* |
| Disable Prototype Mode | Written sign-off to set `PROTOTYPE_MODE=false` | Switch from demo to live | Blocked on A–I above | *TBD by Management* |
