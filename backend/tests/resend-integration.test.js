import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import {
  clearNotificationDedupCache,
  dispatchNotification,
  getNotificationProviderStatus,
  setNotificationResendOverride,
} from '../services/notificationService.js';

const app = createApp();

afterEach(() => {
  process.env.PROTOTYPE_MODE = 'true';
  clearNotificationDedupCache();
  setNotificationResendOverride(null);
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM_EMAIL;
  delete process.env.ADMIN_NOTIFICATION_EMAIL;
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
});

describe('Phase 3 — Resend Email Integration & Notification Provider', () => {
  it('distinguishes configuredProvider=resend from activeProvider=prototype-preview in PROTOTYPE_MODE=true without leaking secrets', async () => {
    process.env.PROTOTYPE_MODE = 'true';
    process.env.RESEND_API_KEY = 're_test_secret_never_leak';
    process.env.RESEND_FROM_EMAIL = 'THE UTOPIA RESORT <noreply@example.com>';

    const status = getNotificationProviderStatus();
    expect(status.prototypeMode).toBe(true);
    expect(status.allowLiveDelivery).toBe(false);
    expect(status.deliveryPolicy).toBe('preview_only_prototype_mode');
    expect(status.configuredProvider).toBe('resend');
    expect(status.activeProvider).toBe('prototype-preview');
    expect(status.otpProvider).toBe('supabase_auth');
    expect(status.resendConfigured).toBe(true);
    expect(JSON.stringify(status)).not.toContain('re_test_secret_never_leak');
    expect(JSON.stringify(status)).not.toContain('noreply@example.com');

    const res = await request(app).get('/api/auth/supabase/status');
    expect(res.status).toBe(200);
    expect(res.body.data.emailNotifications.configuredProvider).toBe('resend');
    expect(res.body.data.emailNotifications.activeProvider).toBe('prototype-preview');
    expect(res.body.data.emailNotifications.otpProvider).toBe('supabase_auth');
    expect(JSON.stringify(res.body)).not.toContain('re_test_secret_never_leak');
  });

  it('delivers order confirmation, room booking request, and admin alert via mocked Resend with deduplication', async () => {
    process.env.ADMIN_NOTIFICATION_EMAIL = 'admin-alerts@example.com';
    const sent = [];
    setNotificationResendOverride(async (payload) => {
      sent.push(payload);
      return { data: { id: `msg-${sent.length}` } };
    });

    const rbRes = await dispatchNotification({
      type: 'room_booking_received',
      recipient: 'guest@example.com',
      subject: 'Booking Request UTP-RM-001',
      dedupKey: 'resend-test-rb-1',
      payload: {
        bookingReference: 'UTP-RM-001',
        roomCategory: 'Suite Room',
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
      },
    });
    expect(rbRes.delivered).toBe(true);
    expect(rbRes.provider).toBe('resend');
    // 1 guest email + 1 admin copy alert
    expect(sent.length).toBe(2);
    expect(sent[1].to).toBe('admin-alerts@example.com');
    expect(sent[1].subject).toContain('[Admin Alert]');

    // Duplicate event within TTL is suppressed
    const dupRes = await dispatchNotification({
      type: 'room_booking_received',
      recipient: 'guest@example.com',
      subject: 'Booking Request UTP-RM-001',
      dedupKey: 'resend-test-rb-1',
      payload: {},
    });
    expect(dupRes.skipped).toBe(true);
    expect(sent.length).toBe(2);

    const ordRes = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'guest@example.com',
      subject: 'Order UTP-FD-001',
      payload: { orderReference: 'UTP-FD-001', amount: 450, paymentMethod: 'COD' },
    });
    expect(ordRes.delivered).toBe(true);
    expect(sent.length).toBe(4);
  });

  it('never throws on Resend delivery failure so orders/bookings cannot be duplicated or rolled back', async () => {
    setNotificationResendOverride(async () => ({
      error: { message: 'Domain is not verified' },
    }));

    const result = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'guest@example.com',
      subject: 'Order UTP-FD-FAIL',
      payload: { orderReference: 'UTP-FD-FAIL', amount: 300 },
    });
    expect(result.delivered).toBe(false);
    expect(result.error).toContain('Domain is not verified');
  });

  it('switches activeProvider to resend only when PROTOTYPE_MODE=false and credentials are set', () => {
    process.env.PROTOTYPE_MODE = 'false';
    process.env.RESEND_API_KEY = 're_mock_live_flag';
    process.env.RESEND_FROM_EMAIL = 'THE UTOPIA RESORT <noreply@example.com>';

    const status = getNotificationProviderStatus();
    expect(status.prototypeMode).toBe(false);
    expect(status.allowLiveDelivery).toBe(true);
    expect(status.deliveryPolicy).toBe('live');
    expect(status.configuredProvider).toBe('resend');
    expect(status.activeProvider).toBe('resend');
  });
});
