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
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
});

describe('Resend Email Integration & Notification Provider', () => {
  it('reports non-secret provider status and keeps live delivery disabled in PROTOTYPE_MODE=true', async () => {
    process.env.PROTOTYPE_MODE = 'true';
    process.env.RESEND_API_KEY = 're_test_secret_never_leak';
    process.env.RESEND_FROM_EMAIL = 'THE UTOPIA RESORT <noreply@example.com>';

    const status = getNotificationProviderStatus();
    expect(status.prototypeMode).toBe(true);
    expect(status.allowLiveDelivery).toBe(false);
    expect(status.activeProvider).toBe('prototype-preview');
    expect(status.resendConfigured).toBe(true);
    expect(JSON.stringify(status)).not.toContain('re_test_secret_never_leak');
    expect(JSON.stringify(status)).not.toContain('noreply@example.com');

    const res = await request(app).get('/api/auth/supabase/status');
    expect(res.status).toBe(200);
    expect(res.body.data.emailNotifications.allowLiveDelivery).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain('re_test_secret_never_leak');
  });

  it('delivers room booking and order emails through Resend override with deduplication', async () => {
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
      payload: { bookingReference: 'UTP-RM-001', roomCategory: 'Suite Room', checkIn: '2027-01-10', checkOut: '2027-01-12' },
    });
    expect(rbRes.delivered).toBe(true);
    expect(rbRes.provider).toBe('resend');
    expect(sent.length).toBe(1);

    // Duplicate event within TTL is suppressed
    const dupRes = await dispatchNotification({
      type: 'room_booking_received',
      recipient: 'guest@example.com',
      subject: 'Booking Request UTP-RM-001',
      dedupKey: 'resend-test-rb-1',
      payload: {},
    });
    expect(dupRes.skipped).toBe(true);
    expect(sent.length).toBe(1);

    const ordRes = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'guest@example.com',
      subject: 'Order UTP-FD-001',
      payload: { orderReference: 'UTP-FD-001', amount: 450, paymentMethod: 'COD' },
    });
    expect(ordRes.delivered).toBe(true);
    expect(sent.length).toBe(2);
  });

  it('switches activeProvider to resend only when PROTOTYPE_MODE=false and credentials are set', () => {
    process.env.PROTOTYPE_MODE = 'false';
    process.env.RESEND_API_KEY = 're_mock_live_flag';
    process.env.RESEND_FROM_EMAIL = 'THE UTOPIA RESORT <noreply@example.com>';

    const status = getNotificationProviderStatus();
    expect(status.prototypeMode).toBe(false);
    expect(status.allowLiveDelivery).toBe(true);
    expect(status.activeProvider).toBe('resend');
  });
});
