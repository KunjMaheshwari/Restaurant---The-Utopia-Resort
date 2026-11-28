# CLIENT PRESENTATION GUIDE — THE UTOPIA RESORT & RESTAURANT (PROTOTYPE)

> **Important Notice for Reviewers**: This website is an **interactive demonstration prototype** prepared for presentation to The Utopia Resort management. **All displayed room tariffs, menu prices, phone numbers (`+91 00000 00000`), email addresses (`*.example.com`), guest accounts, orders, and inquiries are synthetic sample data.** No real reservations, email communications, or payment transactions are processed in Prototype Mode.

---

## 1. Customer Website Walkthrough

1. **Homepage (`/`)**: Royal Heritage Modernism editorial layout showcasing the resort facade, interactive 3D hero frame, sample stay inquiry bar, five room categories, pure vegetarian dining preview, swimming pool sanctuary, wedding venues, curated gallery preview, and sample concierge block.
2. **Stay & Accommodations (`/stay`)**: Full showcase of all 5 room categories (*Suite Room*, *Premier Room*, *Cottage Family Room*, *Deluxe Room*, *Interconnected Room*) with illustrative sample nightly tariffs, amenities, and an internal **Demo Stay Inquiry** form (no external redirect).
3. **Pure Vegetarian Restaurant & Ordering (`/dining`, `/cart`, `/order`, `/myorders`)**:
   - Browse categories, search dishes, add/update quantities in cart, register/sign in, place a **Demo Cash on Delivery** order, track status in `/myorders`, and cancel eligible `Food Processing` orders.
   - Submit a **Table Reservation Inquiry** at the bottom of `/dining`.
4. **Experiences & Leisure (`/experiences`)**: Outdoor swimming pool, Utopia Salon & landscaped gardens, and resort facilities overview.
5. **Weddings, Banquets & Conferences (`/weddings`)**: Mahal venue showcase and interactive wedding/event consultation inquiry form.
6. **Photo Gallery (`/gallery`)**: Filterable photography showcase with keyboard-accessible fullscreen lightbox (`Escape` to close).
7. **Contact Desk (`/contact`)**: Sample contact details and interactive concierge message form with anti-spam and duplicate-submission protection.
8. **Guest Profile (`/profile`)**: Displays guest account details, order history link, table reservation history (with self-service cancellation), and stay inquiry history.

---

## 2. Admin Management Console Walkthrough

The separate Admin Console allows resort management to control day-to-day digital operations:
- **Dashboard (`/`)**: Real-time operational revenue, order counts, recent orders, and popular dishes calculated directly from the database.
- **Orders (`/orders`)**: Search, filter by status/date, paginate, and update fulfillment statuses (`Food Processing` → `Out for delivery` → `Delivered` / `Cancelled`).
- **Menu Management (`/list`, `/add`)**: Add new dishes, edit prices/descriptions, toggle availability/featured flags, or remove items.
- **Table Reservations (`/reservations`)**: Review and update dining table requests.
- **Stay Inquiries (`/stays`)**: Track room inquiries (`pending`, `contacted`, `confirmed`, `cancelled`).
- **Weddings & Events (`/events`)**: Manage wedding and corporate event consultation requests.
- **Contact Desk (`/contacts`)**: Triage and resolve guest contact messages.
- **Customers (`/customers`)**: View registered guest directory, order count/spend, and toggle account status (`Active` / `Suspended`).

---

## 3. Information Required from Resort Management Upon Approval
To transition from Prototype Mode to the live production website, please provide:
1. Verified resort telephone numbers and WhatsApp Business number (if desired).
2. Official guest-facing and concierge email addresses.
3. Approved street address, Google Maps link, and postal PIN code.
4. Approved room categories, descriptions, amenities, and final tariffs.
5. Final pure vegetarian restaurant menu items, descriptions, INR prices, delivery fee, and GST rate.
6. Room booking provider decision (e.g., ResAvenue integration credentials vs. direct inquiry).
7. Approved Privacy Policy, Refund & Cancellation Policy, and Terms & Conditions texts.
8. Final authorized photography and marketing copy.
9. Payment gateway credentials (Stripe or preferred Indian gateway), if online card/UPI checkout is desired.
10. SMTP/email provider credentials for live guest confirmation emails.
