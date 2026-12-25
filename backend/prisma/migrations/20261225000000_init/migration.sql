-- The Utopia Resort & Restaurant — Initial Supabase PostgreSQL Migration
-- Generated to match prisma/schema.prisma with additional CHECK & partial unique constraints.
-- NOTE: No passwords, OTPs, or secrets are stored in any application table.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
DO $$ BEGIN
  CREATE TYPE "AdminRole" AS ENUM ('admin', 'super_admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "FoodOrderStatus" AS ENUM ('Pending', 'Confirmed', 'Preparing', 'Ready', 'OutForDelivery', 'Delivered', 'Cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentMethod" AS ENUM ('COD', 'UPI_QR', 'Stripe', 'PAY_AT_RESORT', 'NONE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('Pending', 'Submitted', 'Verified', 'Rejected', 'Refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "RoomBookingStatus" AS ENUM ('Pending', 'Confirmed', 'Rejected', 'Cancelled', 'CheckedIn', 'CheckedOut', 'Completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "RoomBookingMode" AS ENUM ('booking_request', 'live_inventory');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "GuestType" AS ENUM ('adult', 'child');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ReservationStatus" AS ENUM ('pending', 'confirmed', 'rejected', 'cancelled', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "EventInquiryStatus" AS ENUM ('new', 'contacted', 'confirmed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ContactInquiryStatus" AS ENUM ('new', 'in_progress', 'resolved', 'spam');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "NotificationStatus" AS ENUM ('pending', 'sent', 'failed', 'skipped');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. user_profiles
CREATE TABLE IF NOT EXISTS "user_profiles" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "auth_user_id" UUID UNIQUE,
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "full_name" VARCHAR(100) NOT NULL,
  "email" VARCHAR(160) NOT NULL UNIQUE,
  "phone" VARCHAR(24) NOT NULL DEFAULT '',
  "street" VARCHAR(200) NOT NULL DEFAULT '',
  "city" VARCHAR(80) NOT NULL DEFAULT '',
  "state" VARCHAR(80) NOT NULL DEFAULT '',
  "zipcode" VARCHAR(20) NOT NULL DEFAULT '',
  "country" VARCHAR(80) NOT NULL DEFAULT 'India',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "email_verified" BOOLEAN NOT NULL DEFAULT false,
  "cart_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "last_login_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_user_profiles_active_created" ON "user_profiles" ("is_active", "created_at");

-- 2. admin_users
CREATE TABLE IF NOT EXISTS "admin_users" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "auth_user_id" UUID UNIQUE,
  "profile_id" UUID UNIQUE REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "email" VARCHAR(160) NOT NULL UNIQUE,
  "display_name" VARCHAR(100) NOT NULL,
  "role" "AdminRole" NOT NULL DEFAULT 'admin',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "provisioned_by" VARCHAR(40) NOT NULL DEFAULT 'env',
  "last_login_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_admin_users_role_active" ON "admin_users" ("role", "is_active");

-- 3. auth_profile_metadata
CREATE TABLE IF NOT EXISTS "auth_profile_metadata" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "profile_id" UUID NOT NULL UNIQUE REFERENCES "user_profiles"("id") ON DELETE CASCADE,
  "auth_provider" VARCHAR(40) NOT NULL DEFAULT 'supabase_email_otp',
  "first_signed_in_at" TIMESTAMPTZ(6),
  "last_signed_in_at" TIMESTAMPTZ(6),
  "sign_in_count" INTEGER NOT NULL DEFAULT 0 CHECK ("sign_in_count" >= 0),
  "marketing_opt_in" BOOLEAN NOT NULL DEFAULT false,
  "preferred_locale" VARCHAR(16) NOT NULL DEFAULT 'en-IN',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

-- 4. food_categories
CREATE TABLE IF NOT EXISTS "food_categories" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" VARCHAR(80) NOT NULL UNIQUE,
  "name" VARCHAR(80) NOT NULL UNIQUE,
  "description" VARCHAR(400) NOT NULL DEFAULT '',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_food_categories_active_sort" ON "food_categories" ("is_active", "sort_order");

-- 5. food_items
CREATE TABLE IF NOT EXISTS "food_items" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "category_id" UUID NOT NULL REFERENCES "food_categories"("id") ON DELETE RESTRICT,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(600) NOT NULL,
  "price" NUMERIC(12, 2) NOT NULL CHECK ("price" > 0),
  "image_url" VARCHAR(500) NOT NULL,
  "is_vegetarian" BOOLEAN NOT NULL DEFAULT true,
  "dietary_tags" TEXT[] NOT NULL DEFAULT ARRAY['Pure Veg']::TEXT[],
  "available" BOOLEAN NOT NULL DEFAULT true,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_food_items_cat_avail" ON "food_items" ("category_id", "available");
CREATE INDEX IF NOT EXISTS "idx_food_items_avail_feat" ON "food_items" ("available", "featured");
CREATE INDEX IF NOT EXISTS "idx_food_items_price" ON "food_items" ("price");

-- 6. food_orders
CREATE TABLE IF NOT EXISTS "food_orders" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "order_reference" VARCHAR(40) NOT NULL UNIQUE,
  "user_profile_id" UUID REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "auth_user_id" UUID,
  "customer_name" VARCHAR(120) NOT NULL,
  "email" VARCHAR(160) NOT NULL,
  "phone" VARCHAR(24) NOT NULL,
  "delivery_street" VARCHAR(200) NOT NULL,
  "delivery_city" VARCHAR(80) NOT NULL,
  "delivery_state" VARCHAR(80) NOT NULL,
  "delivery_zipcode" VARCHAR(20) NOT NULL,
  "delivery_country" VARCHAR(80) NOT NULL DEFAULT 'India',
  "subtotal" NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK ("subtotal" >= 0),
  "tax_rate" NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK ("tax_rate" >= 0 AND "tax_rate" <= 50),
  "tax_amount" NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK ("tax_amount" >= 0),
  "discount" NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK ("discount" >= 0),
  "delivery_charge" NUMERIC(12, 2) NOT NULL DEFAULT 50 CHECK ("delivery_charge" >= 0),
  "grand_total" NUMERIC(12, 2) NOT NULL CHECK ("grand_total" >= 0),
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'COD',
  "payment_status" "PaymentStatus" NOT NULL DEFAULT 'Pending',
  "order_status" "FoodOrderStatus" NOT NULL DEFAULT 'Pending',
  "special_instructions" VARCHAR(500) NOT NULL DEFAULT '',
  "admin_notes" VARCHAR(600) NOT NULL DEFAULT '',
  "status_history_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "idempotency_key" VARCHAR(120),
  "cancelled_at" TIMESTAMPTZ(6),
  "cancellation_reason" VARCHAR(300) NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "uniq_food_order_idempotency" UNIQUE ("user_profile_id", "idempotency_key")
);
CREATE INDEX IF NOT EXISTS "idx_food_orders_user_created" ON "food_orders" ("user_profile_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_food_orders_auth_created" ON "food_orders" ("auth_user_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_food_orders_status_created" ON "food_orders" ("order_status", "created_at");
CREATE INDEX IF NOT EXISTS "idx_food_orders_pay_method_status" ON "food_orders" ("payment_method", "payment_status");
CREATE INDEX IF NOT EXISTS "idx_food_orders_email" ON "food_orders" ("email");

-- 7. food_order_items
CREATE TABLE IF NOT EXISTS "food_order_items" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" UUID NOT NULL REFERENCES "food_orders"("id") ON DELETE CASCADE,
  "food_item_id" UUID REFERENCES "food_items"("id") ON DELETE SET NULL,
  "item_name" VARCHAR(120) NOT NULL,
  "category" VARCHAR(80) NOT NULL DEFAULT '',
  "unit_price" NUMERIC(12, 2) NOT NULL CHECK ("unit_price" >= 0),
  "quantity" INTEGER NOT NULL CHECK ("quantity" >= 1 AND "quantity" <= 50),
  "line_total" NUMERIC(12, 2) NOT NULL CHECK ("line_total" >= 0),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_food_order_items_order" ON "food_order_items" ("order_id");

-- 8. food_payments (with partial unique active/verified UTR guard)
CREATE TABLE IF NOT EXISTS "food_payments" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" UUID NOT NULL REFERENCES "food_orders"("id") ON DELETE CASCADE,
  "payment_method" "PaymentMethod" NOT NULL,
  "payment_status" "PaymentStatus" NOT NULL DEFAULT 'Pending',
  "amount" NUMERIC(12, 2) NOT NULL CHECK ("amount" >= 0),
  "upi_transaction_reference" VARCHAR(32),
  "stripe_session_id" VARCHAR(160),
  "submitted_at" TIMESTAMPTZ(6),
  "verified_at" TIMESTAMPTZ(6),
  "verified_by_admin_id" UUID,
  "rejection_reason" VARCHAR(300) NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_food_payments_order" ON "food_payments" ("order_id");
CREATE INDEX IF NOT EXISTS "idx_food_payments_status_method" ON "food_payments" ("payment_status", "payment_method");
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_active_food_upi_utr"
  ON "food_payments" ("upi_transaction_reference")
  WHERE "upi_transaction_reference" IS NOT NULL AND "payment_status" IN ('Submitted', 'Verified');

-- 9. room_categories
CREATE TABLE IF NOT EXISTS "room_categories" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "slug" VARCHAR(80) NOT NULL UNIQUE,
  "name" VARCHAR(80) NOT NULL UNIQUE,
  "description" VARCHAR(1000) NOT NULL,
  "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "facilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "size_sq_ft" INTEGER,
  "bed_type" VARCHAR(120) NOT NULL DEFAULT '',
  "max_adults" INTEGER NOT NULL DEFAULT 2 CHECK ("max_adults" >= 1),
  "max_children" INTEGER NOT NULL DEFAULT 1 CHECK ("max_children" >= 0),
  "sample_tariff_inr" NUMERIC(12, 2) CHECK ("sample_tariff_inr" IS NULL OR "sample_tariff_inr" >= 0),
  "live_price_per_night" NUMERIC(12, 2) CHECK ("live_price_per_night" IS NULL OR "live_price_per_night" >= 0),
  "total_inventory" INTEGER CHECK ("total_inventory" IS NULL OR "total_inventory" >= 0),
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);

-- 10. room_availability
CREATE TABLE IF NOT EXISTS "room_availability" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "room_category_id" UUID NOT NULL REFERENCES "room_categories"("id") ON DELETE CASCADE,
  "date" DATE NOT NULL,
  "total_rooms" INTEGER NOT NULL CHECK ("total_rooms" >= 0),
  "reserved_rooms" INTEGER NOT NULL DEFAULT 0 CHECK ("reserved_rooms" >= 0),
  "blocked_rooms" INTEGER NOT NULL DEFAULT 0 CHECK ("blocked_rooms" >= 0),
  "is_blocked" BOOLEAN NOT NULL DEFAULT false,
  "note" VARCHAR(300) NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "uniq_room_category_date" UNIQUE ("room_category_id", "date"),
  CONSTRAINT "chk_room_availability_cap" CHECK ("reserved_rooms" + "blocked_rooms" <= "total_rooms")
);

-- 11. room_bookings
CREATE TABLE IF NOT EXISTS "room_bookings" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "booking_reference" VARCHAR(40) NOT NULL UNIQUE,
  "user_profile_id" UUID REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "auth_user_id" UUID,
  "room_category_id" UUID NOT NULL REFERENCES "room_categories"("id") ON DELETE RESTRICT,
  "customer_name" VARCHAR(100) NOT NULL,
  "email" VARCHAR(160) NOT NULL,
  "phone" VARCHAR(24) NOT NULL,
  "number_of_rooms" INTEGER NOT NULL DEFAULT 1 CHECK ("number_of_rooms" >= 1 AND "number_of_rooms" <= 20),
  "check_in" DATE NOT NULL,
  "check_out" DATE NOT NULL,
  "nights" INTEGER NOT NULL CHECK ("nights" >= 1 AND "nights" <= 90),
  "adults" INTEGER NOT NULL DEFAULT 2 CHECK ("adults" >= 1 AND "adults" <= 40),
  "children" INTEGER NOT NULL DEFAULT 0 CHECK ("children" >= 0 AND "children" <= 40),
  "special_requests" VARCHAR(800) NOT NULL DEFAULT '',
  "price_per_night" NUMERIC(12, 2) CHECK ("price_per_night" IS NULL OR "price_per_night" >= 0),
  "is_sample_pricing" BOOLEAN NOT NULL DEFAULT true,
  "tax_rate" NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK ("tax_rate" >= 0 AND "tax_rate" <= 50),
  "tax_amount" NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK ("tax_amount" >= 0),
  "total_amount" NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK ("total_amount" >= 0),
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'PAY_AT_RESORT',
  "payment_status" "PaymentStatus" NOT NULL DEFAULT 'Pending',
  "upi_transaction_reference" VARCHAR(32),
  "booking_status" "RoomBookingStatus" NOT NULL DEFAULT 'Pending',
  "booking_mode" "RoomBookingMode" NOT NULL DEFAULT 'booking_request',
  "admin_notes" VARCHAR(1000) NOT NULL DEFAULT '',
  "cancellation_reason" VARCHAR(300) NOT NULL DEFAULT '',
  "cancelled_at" TIMESTAMPTZ(6),
  "idempotency_key" VARCHAR(120),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT "chk_room_dates_order" CHECK ("check_out" > "check_in"),
  CONSTRAINT "uniq_room_booking_idempotency" UNIQUE ("user_profile_id", "idempotency_key")
);
CREATE INDEX IF NOT EXISTS "idx_room_bookings_user_created" ON "room_bookings" ("user_profile_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_room_bookings_auth_created" ON "room_bookings" ("auth_user_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_room_bookings_cat_dates_status" ON "room_bookings" ("room_category_id", "check_in", "check_out", "booking_status");
CREATE INDEX IF NOT EXISTS "idx_room_bookings_status_checkin" ON "room_bookings" ("booking_status", "check_in");
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_active_room_booking_utr"
  ON "room_bookings" ("upi_transaction_reference")
  WHERE "upi_transaction_reference" IS NOT NULL AND "payment_status" IN ('Submitted', 'Verified');

-- 12. room_booking_guests
CREATE TABLE IF NOT EXISTS "room_booking_guests" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" UUID NOT NULL REFERENCES "room_bookings"("id") ON DELETE CASCADE,
  "full_name" VARCHAR(100) NOT NULL,
  "guest_type" "GuestType" NOT NULL DEFAULT 'adult',
  "age" INTEGER CHECK ("age" IS NULL OR ("age" >= 0 AND "age" <= 120)),
  "notes" VARCHAR(200) NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_room_booking_guests_booking" ON "room_booking_guests" ("booking_id");

-- 13. room_booking_status_history
CREATE TABLE IF NOT EXISTS "room_booking_status_history" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "booking_id" UUID NOT NULL REFERENCES "room_bookings"("id") ON DELETE CASCADE,
  "event_type" VARCHAR(40) NOT NULL,
  "previous_status" "RoomBookingStatus",
  "new_status" "RoomBookingStatus",
  "previous_payment_status" "PaymentStatus",
  "new_payment_status" "PaymentStatus",
  "changed_by_auth_user_id" UUID,
  "changed_by_role" VARCHAR(20) NOT NULL DEFAULT 'system',
  "note" VARCHAR(500) NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_room_booking_hist_booking_created" ON "room_booking_status_history" ("booking_id", "created_at");

-- 14. table_reservations
CREATE TABLE IF NOT EXISTS "table_reservations" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "user_profile_id" UUID REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "auth_user_id" UUID,
  "name" VARCHAR(100) NOT NULL,
  "phone" VARCHAR(24) NOT NULL,
  "email" VARCHAR(160) NOT NULL,
  "reservation_date" DATE NOT NULL,
  "time_slot" VARCHAR(24) NOT NULL,
  "guests" INTEGER NOT NULL CHECK ("guests" >= 1 AND "guests" <= 30),
  "special_requests" VARCHAR(500) NOT NULL DEFAULT '',
  "admin_notes" VARCHAR(500) NOT NULL DEFAULT '',
  "status" "ReservationStatus" NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_table_res_date_status" ON "table_reservations" ("reservation_date", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_active_table_reservation"
  ON "table_reservations" ("email", "reservation_date", "time_slot")
  WHERE "status" IN ('pending', 'confirmed');

-- 15. event_inquiries
CREATE TABLE IF NOT EXISTS "event_inquiries" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "user_profile_id" UUID REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "auth_user_id" UUID,
  "name" VARCHAR(100) NOT NULL,
  "email" VARCHAR(160) NOT NULL,
  "phone" VARCHAR(24) NOT NULL,
  "event_type" VARCHAR(100) NOT NULL,
  "event_date" DATE NOT NULL,
  "guest_count" INTEGER NOT NULL CHECK ("guest_count" >= 1 AND "guest_count" <= 5000),
  "venue_preference" VARCHAR(120) NOT NULL DEFAULT '',
  "budget_range" VARCHAR(80) NOT NULL DEFAULT '',
  "requirements" VARCHAR(1000) NOT NULL DEFAULT '',
  "admin_notes" VARCHAR(600) NOT NULL DEFAULT '',
  "status" "EventInquiryStatus" NOT NULL DEFAULT 'new',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_event_inquiries_date_status" ON "event_inquiries" ("event_date", "status");

-- 16. contact_inquiries
CREATE TABLE IF NOT EXISTS "contact_inquiries" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "user_profile_id" UUID REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "auth_user_id" UUID,
  "name" VARCHAR(100) NOT NULL,
  "email" VARCHAR(160) NOT NULL,
  "phone" VARCHAR(24) NOT NULL DEFAULT '',
  "subject" VARCHAR(140) NOT NULL,
  "message" VARCHAR(2000) NOT NULL,
  "admin_notes" VARCHAR(600) NOT NULL DEFAULT '',
  "status" "ContactInquiryStatus" NOT NULL DEFAULT 'new',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_contact_inquiries_status_created" ON "contact_inquiries" ("status", "created_at");

-- 17. gallery_items
CREATE TABLE IF NOT EXISTS "gallery_items" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "legacy_mongo_id" VARCHAR(32) UNIQUE,
  "title" VARCHAR(120) NOT NULL,
  "category" VARCHAR(40) NOT NULL,
  "image_url" VARCHAR(500) NOT NULL,
  "description" VARCHAR(400) NOT NULL DEFAULT '',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "published" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_gallery_items_cat_pub" ON "gallery_items" ("category", "published", "sort_order");

-- 18. notifications
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_profile_id" UUID REFERENCES "user_profiles"("id") ON DELETE SET NULL,
  "event_type" VARCHAR(60) NOT NULL,
  "channel" VARCHAR(24) NOT NULL DEFAULT 'email',
  "recipient_masked" VARCHAR(160) NOT NULL,
  "subject" VARCHAR(200) NOT NULL,
  "dedup_key" VARCHAR(160) UNIQUE,
  "status" "NotificationStatus" NOT NULL DEFAULT 'pending',
  "provider" VARCHAR(32) NOT NULL DEFAULT 'resend',
  "provider_message_id" VARCHAR(120),
  "error_message" VARCHAR(400) NOT NULL DEFAULT '',
  "sent_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_notifications_event_status" ON "notifications" ("event_type", "status");
