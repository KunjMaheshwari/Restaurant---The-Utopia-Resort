import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import {
  setSupabaseAuthVerifierOverride,
} from '../middleware/supabaseAuth.js';
import {
  deterministicUuid,
  mapBookingStatus,
  mapOrderStatus,
  mapPaymentMethod,
  mapPaymentStatus,
} from '../src/utils/migrationMapper.js';

const app = createApp();

afterEach(() => {
  setSupabaseAuthVerifierOverride(null);
  delete process.env.ADMIN_EMAIL;
});

describe('Supabase Auth Middleware & Endpoints', () => {
  it('returns status metadata without leaking secrets', async () => {
    const res = await request(app).get('/api/auth/supabase/status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('supabaseConfigured');
    expect(res.body.data).toHaveProperty('postgresConfigured');
    expect(JSON.stringify(res.body)).not.toContain('SERVICE_ROLE');
  });

  it('rejects missing or invalid Supabase bearer tokens with 401', async () => {
    const noTok = await request(app).get('/api/auth/supabase/me');
    expect(noTok.status).toBe(401);

    setSupabaseAuthVerifierOverride(async () => null);
    const badTok = await request(app)
      .get('/api/auth/supabase/me')
      .set('Authorization', 'Bearer expired-or-invalid-token');
    expect(badTok.status).toBe(401);
  });

  it('ignores spoofed body userId/role and blocks customer from admin endpoint', async () => {
    setSupabaseAuthVerifierOverride(async (tok) => {
      if (tok === 'cust-token') {
        return {
          id: '11111111-1111-4111-8111-111111111111',
          email: 'customer@example.com',
          email_confirmed_at: new Date().toISOString(),
        };
      }
      return null;
    });

    const syncRes = await request(app)
      .post('/api/auth/supabase/sync')
      .set('Authorization', 'Bearer cust-token')
      .send({
        userId: '99999999-9999-4999-8999-999999999999',
        role: 'admin',
        fullName: 'Guest Customer',
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.profile.authUserId).toBe('11111111-1111-4111-8111-111111111111');
    expect(syncRes.body.data.profile.role).toBe('customer');

    const adminAttempt = await request(app)
      .get('/api/auth/supabase/admin/verify')
      .set('Authorization', 'Bearer cust-token');
    expect(adminAttempt.status).toBe(403);
  });

  it('allows env-provisioned admin email to pass requireAdmin', async () => {
    process.env.ADMIN_EMAIL = 'admin@theutopiaresort.example.com';
    setSupabaseAuthVerifierOverride(async () => ({
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@theutopiaresort.example.com',
      email_confirmed_at: new Date().toISOString(),
    }));

    const res = await request(app)
      .get('/api/auth/supabase/admin/verify')
      .set('Authorization', 'Bearer admin-token');
    expect(res.status).toBe(200);
    expect(res.body.authorized).toBe(true);
    expect(res.body.user.role).toBe('admin');
  });
});

describe('MongoDB -> Supabase PostgreSQL Migration Mapper & SQL Safety', () => {
  it('generates deterministic UUIDv5 values preserving idempotency and entity isolation', () => {
    const u1 = deterministicUuid('user', '65f200000000000000000001');
    const u1Repeat = deterministicUuid('user', '65f200000000000000000001');
    const o1 = deterministicUuid('order', '65f200000000000000000001');

    expect(u1).toBe(u1Repeat);
    expect(u1).not.toBe(o1);
    expect(u1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('maps legacy Mongo statuses and payment methods safely', () => {
    expect(mapOrderStatus('Food Processing')).toBe('Preparing');
    expect(mapOrderStatus('Out for delivery')).toBe('OutForDelivery');
    expect(mapOrderStatus('Delivered')).toBe('Delivered');
    expect(mapPaymentStatus('paid')).toBe('Verified');
    expect(mapPaymentStatus('submitted')).toBe('Submitted');
    expect(mapPaymentStatus('rejected')).toBe('Rejected');
    expect(mapBookingStatus('Checked In')).toBe('CheckedIn');
    expect(mapPaymentMethod('UPI_QR')).toBe('UPI_QR');
  });

  it('enables RLS on all 18 PostgreSQL tables and omits passwords/OTPs from schema', () => {
    const rlsSql = fs.readFileSync(path.join(process.cwd(), 'prisma/rls.sql'), 'utf8');
    const initSql = fs.readFileSync(
      path.join(process.cwd(), 'prisma/migrations/20261225000000_init/migration.sql'),
      'utf8'
    );

    const expectedTables = [
      'user_profiles',
      'admin_users',
      'auth_profile_metadata',
      'food_categories',
      'food_items',
      'food_orders',
      'food_order_items',
      'food_payments',
      'room_categories',
      'room_availability',
      'room_bookings',
      'room_booking_guests',
      'room_booking_status_history',
      'table_reservations',
      'event_inquiries',
      'contact_inquiries',
      'gallery_items',
      'notifications',
    ];

    for (const tbl of expectedTables) {
      expect(rlsSql).toContain(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`);
    }
    expect(rlsSql).toContain('public.is_active_admin()');
    expect(initSql).toContain('uniq_active_food_upi_utr');
    expect(initSql).toContain('uniq_active_room_booking_utr');
    expect(initSql).toContain('chk_room_dates_order');
    expect(initSql).not.toMatch(/"password"\s+/i);
    expect(initSql).not.toMatch(/"otp_hash"\s+/i);
  });
});
