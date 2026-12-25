# Management Input Requirements Worksheet

Please return the following confirmed details before `PROTOTYPE_MODE` is switched to `false`:

1. **Official Contact Details** (maps to Render env vars required by Phase 11 R-02 gate):
   - Official Reception Phone (`RESORT_CONTACT_PHONE`): `_______________________`
   - Official Reservations Email (`RESORT_CONTACT_EMAIL`): `_______________________`
   - Secondary Concierge Email (`RESORT_CONCIERGE_EMAIL`): `_______________________`
   - Full Street Address + PIN (`RESORT_ADDRESS`): `_______________________`
   - Google Maps Share Link & WhatsApp Number: `_______________________`
   - Official Social Media URLs (Instagram / Facebook / YouTube): `_______________________`
2. **Accommodation Data** (per category: Suite, Premier, Cottage Family, Deluxe, Interconnected):
   - Approved description, exact area (sq. ft.), max adults/children, verified amenities
   - Base nightly tariff (INR), seasonal rules, and actual number of rooms available
3. **Restaurant & Pricing**:
   - Final pure vegetarian menu spreadsheet (category, dish name, description, INR price, dietary notes)
   - Operating hours (breakfast, lunch, dinner, room service)
   - Approved delivery fee (`DELIVERY_CHARGE_INR`) & GST rate (`TAX_RATE_PERCENT`)
4. **Weddings & Events**:
   - Exact venue/hall/lawn names and seated/floating guest capacities
5. **Policies & Payments**:
   - Check-in / check-out times, cancellation & refund policy, privacy policy, terms & conditions
   - Official merchant UPI QR code image & named payment reconciliation owner
6. **Photography & Admin Staff**:
   - High-resolution approved photos matching `docs/ASSET_REPLACEMENT_TRACKER.md`
   - Authorized admin staff emails for the `admin_users` allowlist
7. **Domain & Email Setup**:
   - Complete DNS verification for the custom domain in Resend Dashboard and confirm Supabase Custom SMTP sender email
