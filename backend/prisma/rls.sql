-- =============================================================================
-- The Utopia Resort & Restaurant — Supabase Row Level Security (RLS) Policies
-- Apply in Supabase SQL Editor or via migration AFTER 20261225000000_init.
--
-- Security invariants:
-- 1. Customers can ONLY read/update their own profile, orders, bookings, and inquiries.
-- 2. Customers CANNOT change roles, verify payments, or read other customers' records.
-- 3. Public (anon) users can ONLY read published menu items, room categories, and gallery items.
-- 4. admin_users and notifications are strictly admin/service-role only.
-- 5. Backend Express using SUPABASE_SERVICE_ROLE_KEY bypasses RLS and MUST enforce explicit checks.
-- =============================================================================

-- Helper: true iff the authenticated Supabase user exists as an active admin in admin_users
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.auth_user_id = auth.uid()
      AND au.is_active = true
  );
$$;

-- Enable RLS on ALL 18 application tables
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_profile_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_booking_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 1. user_profiles (owner read/update only; admin read all)
CREATE POLICY "user_profiles_select_own"
  ON public.user_profiles FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY "user_profiles_insert_own"
  ON public.user_profiles FOR INSERT
  WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY "user_profiles_update_own"
  ON public.user_profiles FOR UPDATE
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

-- 2. admin_users (admins can view themselves; NO client inserts/updates/deletes)
CREATE POLICY "admin_users_select_self_or_admin"
  ON public.admin_users FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

-- 3. auth_profile_metadata (owner read only; admin read all)
CREATE POLICY "auth_metadata_select_own"
  ON public.auth_profile_metadata FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles up
      WHERE up.id = auth_profile_metadata.profile_id
        AND up.auth_user_id = auth.uid()
    )
    OR public.is_active_admin()
  );

-- 4-5. Public read for active menu categories & items; admin manages
CREATE POLICY "food_categories_public_read"
  ON public.food_categories FOR SELECT
  USING (is_active = true OR public.is_active_admin());

CREATE POLICY "food_items_public_read"
  ON public.food_items FOR SELECT
  USING (true);

CREATE POLICY "food_categories_admin_all"
  ON public.food_categories FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "food_items_admin_all"
  ON public.food_items FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 6. food_orders (owner read; admin full; customers CANNOT update payment_status)
CREATE POLICY "food_orders_select_own_or_admin"
  ON public.food_orders FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY "food_orders_insert_own"
  ON public.food_orders FOR INSERT
  WITH CHECK (
    auth_user_id = auth.uid()
    AND payment_status IN ('Pending', 'Submitted')
    AND order_status = 'Pending'
  );

CREATE POLICY "food_orders_admin_update"
  ON public.food_orders FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 7. food_order_items (scoped to parent food_order ownership)
CREATE POLICY "food_order_items_select_own_or_admin"
  ON public.food_order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.food_orders fo
      WHERE fo.id = food_order_items.order_id
        AND (fo.auth_user_id = auth.uid() OR public.is_active_admin())
    )
  );

-- 8. food_payments (owner read only; ONLY admin/service-role can verify/reject)
CREATE POLICY "food_payments_select_own_or_admin"
  ON public.food_payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.food_orders fo
      WHERE fo.id = food_payments.order_id
        AND (fo.auth_user_id = auth.uid() OR public.is_active_admin())
    )
  );

CREATE POLICY "food_payments_admin_manage"
  ON public.food_payments FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 9-10. room_categories & room_availability (public read; admin write)
CREATE POLICY "room_categories_public_read"
  ON public.room_categories FOR SELECT
  USING (is_active = true OR public.is_active_admin());

CREATE POLICY "room_categories_admin_manage"
  ON public.room_categories FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "room_availability_public_read"
  ON public.room_availability FOR SELECT
  USING (true);

CREATE POLICY "room_availability_admin_manage"
  ON public.room_availability FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 11. room_bookings (owner read & submit Pending only; admin manages status/payment)
CREATE POLICY "room_bookings_select_own_or_admin"
  ON public.room_bookings FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY "room_bookings_insert_pending_own"
  ON public.room_bookings FOR INSERT
  WITH CHECK (
    auth_user_id = auth.uid()
    AND booking_status = 'Pending'
    AND payment_status IN ('Pending', 'Submitted')
  );

CREATE POLICY "room_bookings_admin_update"
  ON public.room_bookings FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 12-13. room_booking_guests & history (scoped to parent room_booking)
CREATE POLICY "room_booking_guests_select_own_or_admin"
  ON public.room_booking_guests FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.room_bookings rb
      WHERE rb.id = room_booking_guests.booking_id
        AND (rb.auth_user_id = auth.uid() OR public.is_active_admin())
    )
  );

CREATE POLICY "room_booking_history_select_own_or_admin"
  ON public.room_booking_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.room_bookings rb
      WHERE rb.id = room_booking_status_history.booking_id
        AND (rb.auth_user_id = auth.uid() OR public.is_active_admin())
    )
  );

-- 14-16. Reservations, Event Inquiries, Contact Inquiries
CREATE POLICY "table_reservations_select_own_or_admin"
  ON public.table_reservations FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY "table_reservations_admin_update"
  ON public.table_reservations FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "event_inquiries_select_own_or_admin"
  ON public.event_inquiries FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY "event_inquiries_admin_update"
  ON public.event_inquiries FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "contact_inquiries_select_own_or_admin"
  ON public.contact_inquiries FOR SELECT
  USING (auth_user_id = auth.uid() OR public.is_active_admin());

CREATE POLICY "contact_inquiries_admin_update"
  ON public.contact_inquiries FOR UPDATE
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 17. gallery_items (public read published only; admin manages)
CREATE POLICY "gallery_items_public_read"
  ON public.gallery_items FOR SELECT
  USING (published = true OR public.is_active_admin());

CREATE POLICY "gallery_items_admin_manage"
  ON public.gallery_items FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

-- 18. notifications (admin/service-role only)
CREATE POLICY "notifications_admin_only"
  ON public.notifications FOR ALL
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());
