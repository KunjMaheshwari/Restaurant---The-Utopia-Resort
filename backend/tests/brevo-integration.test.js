import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { getPrototypeConfig } from '../config/prototypeConfig.js';
import { getBrevoProviderConfig, sendBrevoEmail } from '../services/email/brevoProvider.js';
import {
  clearNotificationDedupCache,
  dispatchNotification,
  getNotificationProviderStatus,
  setNotificationProviderOverride,
} from '../services/notificationService.js';

const app = createApp();

afterEach(() => {
  process.env.PROTOTYPE_MODE = 'true';
  clearNotificationDedupCache();
  setNotificationProviderOverride(null);
  delete process.env.EMAIL_PROVIDER;
  delete process.env.BREVO_API_KEY;
  delete process.env.BREVO_SENDER_NAME;
  delete process.env.BREVO_SENDER_EMAIL;
  delete process.env.BREVO_TIMEOUT_MS;
  delete process.env.ADMIN_NOTIFICATION_EMAIL;
  vi.restoreAllMocks();
});

describe('Brevo Provider Initialization & Validation', () => {
  it('1. initializes Brevo provider config with defaults when API key and valid sender are set', () => {
    process.env.EMAIL_PROVIDER = 'brevo';
    process.env.BREVO_API_KEY = 'xkeysib-mock-test-key-never-leak';
    process.env.BREVO_SENDER_EMAIL = 'reservations@theutopiaresort.in';

    const cfg = getBrevoProviderConfig();
    expect(cfg.provider).toBe('brevo');
    expect(cfg.isBrevoSelected).toBe(true);
    expect(cfg.apiKeyConfigured).toBe(true);
    expect(cfg.senderEmailConfigured).toBe(true);
    expect(cfg.senderEmailValid).toBe(true);
    expect(cfg.configured).toBe(true);
    expect(cfg.timeoutMs).toBe(10000);
    // Must never leak API key or raw sender email in config diagnostics
    expect(JSON.stringify(cfg)).not.toContain('xkeysib-mock-test-key-never-leak');
    expect(JSON.stringify(cfg)).not.toContain('reservations@theutopiaresort.in');
  });

  it('2. fails safely when BREVO_API_KEY is missing', async () => {
    process.env.EMAIL_PROVIDER = 'brevo';
    process.env.BREVO_SENDER_EMAIL = 'reservations@theutopiaresort.in';

    const cfg = getBrevoProviderConfig();
    expect(cfg.configured).toBe(false);
    expect(cfg.apiKeyConfigured).toBe(false);

    await expect(
      sendBrevoEmail({
        to: 'guest@example.com',
        subject: 'Test Subject',
        htmlContent: '<p>Hello</p>',
        textContent: 'Hello',
        fetchImpl: vi.fn(),
      })
    ).rejects.toThrow(/BREVO_API_KEY/i);
  });

  it('3. fails safely on missing or invalid BREVO_SENDER_EMAIL configuration', async () => {
    process.env.EMAIL_PROVIDER = 'brevo';
    process.env.BREVO_API_KEY = 'xkeysib-mock-test-key';
    process.env.BREVO_SENDER_EMAIL = 'not-a-valid-email';

    const cfg = getBrevoProviderConfig();
    expect(cfg.senderEmailValid).toBe(false);
    expect(cfg.configured).toBe(false);

    await expect(
      sendBrevoEmail({
        to: 'guest@example.com',
        subject: 'Test Subject',
        htmlContent: '<p>Hello</p>',
        textContent: 'Hello',
        fetchImpl: vi.fn(),
      })
    ).rejects.toThrow(/BREVO_SENDER_EMAIL/i);
  });

  it('4. sends a valid transactional email payload to Brevo v3 API and returns provider messageId', async () => {
    process.env.EMAIL_PROVIDER = 'brevo';
    process.env.BREVO_API_KEY = 'xkeysib-secret-api-key';
    process.env.BREVO_SENDER_NAME = 'The Utopia Resort';
    process.env.BREVO_SENDER_EMAIL = 'noreply@theutopiaresort.in';

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ messageId: '<20261226.brevo.msg.001@smtp-relay.mailin.fr>' }),
    });

    const result = await sendBrevoEmail({
      to: 'guest@example.com',
      toName: 'Aarav',
      subject: 'Room Booking Request Received',
      htmlContent: '<p>Booking received</p>',
      textContent: 'Booking received',
      tags: ['room_booking_received'],
      fetchImpl: mockFetch,
    });

    expect(result).toEqual({
      provider: 'brevo',
      messageId: '<20261226.brevo.msg.001@smtp-relay.mailin.fr>',
      statusCode: 201,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers['api-key']).toBe('xkeysib-secret-api-key');

    const sentBody = JSON.parse(init.body);
    expect(sentBody.sender).toEqual({
      name: 'The Utopia Resort',
      email: 'noreply@theutopiaresort.in',
    });
    expect(sentBody.to).toEqual([{ email: 'guest@example.com', name: 'Aarav' }]);
    expect(sentBody.htmlContent).toBe('<p>Booking received</p>');
    expect(sentBody.textContent).toBe('Booking received');
    expect(sentBody.tags).toEqual(['room_booking_received']);
  });

  it('5. handles Brevo API HTTP error responses cleanly without leaking API keys', async () => {
    process.env.BREVO_API_KEY = 'xkeysib-secret-should-never-appear';
    process.env.BREVO_SENDER_EMAIL = 'noreply@theutopiaresort.in';

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ code: 'unauthorized', message: 'Key not found' }),
    });

    let caughtError = null;
    try {
      await sendBrevoEmail({
        to: 'guest@example.com',
        subject: 'Order Received',
        htmlContent: '<p>Order</p>',
        textContent: 'Order',
        fetchImpl: mockFetch,
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeTruthy();
    expect(caughtError.message).toContain('Brevo API error (401): Key not found');
    expect(caughtError.message).not.toContain('xkeysib-secret-should-never-appear');
  });

  it('6. handles Brevo API timeouts cleanly via AbortController', async () => {
    process.env.BREVO_API_KEY = 'xkeysib-timeout-test';
    process.env.BREVO_SENDER_EMAIL = 'noreply@theutopiaresort.in';

    const mockFetch = vi.fn((_url, { signal }) => {
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    });

    await expect(
      sendBrevoEmail({
        to: 'guest@example.com',
        subject: 'Slow Request',
        htmlContent: '<p>Hi</p>',
        textContent: 'Hi',
        timeoutMs: 25,
        fetchImpl: mockFetch,
      })
    ).rejects.toThrow(/timed out after 25ms/i);
  });
});

describe('Notification Service — Prototype Safety, Flows, Routing & Deduplication', () => {
  it('7. keeps activeProvider=prototype-preview in PROTOTYPE_MODE=true and does not send live emails', async () => {
    process.env.PROTOTYPE_MODE = 'true';
    process.env.EMAIL_PROVIDER = 'brevo';
    process.env.BREVO_API_KEY = 'xkeysib-never-leak-in-status';
    process.env.BREVO_SENDER_EMAIL = 'noreply@theutopiaresort.in';

    const status = getNotificationProviderStatus();
    expect(status.prototypeMode).toBe(true);
    expect(status.allowLiveDelivery).toBe(false);
    expect(status.deliveryPolicy).toBe('preview_only_prototype_mode');
    expect(status.configuredProvider).toBe('brevo');
    expect(status.activeProvider).toBe('prototype-preview');
    expect(status.otpProvider).toBe('supabase_auth');
    expect(status.brevoConfigured).toBe(true);
    expect(JSON.stringify(status)).not.toContain('xkeysib-never-leak-in-status');
    expect(JSON.stringify(status)).not.toContain('noreply@theutopiaresort.in');

    const res = await request(app).get('/api/auth/supabase/status');
    expect(res.status).toBe(200);
    expect(res.body.data.emailNotifications.configuredProvider).toBe('brevo');
    expect(res.body.data.emailNotifications.activeProvider).toBe('prototype-preview');
    expect(res.body.data.emailNotifications.otpProvider).toBe('supabase_auth');
    expect(JSON.stringify(res.body)).not.toContain('xkeysib-never-leak-in-status');

    const previewResult = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'guest@example.com',
      subject: 'Order Received',
      payload: { orderReference: 'UTP-FD-PREVIEW', amount: 550, paymentMethod: 'COD' },
    });
    expect(previewResult.delivered).toBe(false);
    expect(previewResult.provider).toBe('prototype-preview');
    expect(previewResult.preview).toBe(true);
  });

  it('8-12. routes customer & admin notifications with HTML + plain text for reservations, orders, and room bookings', async () => {
    process.env.ADMIN_NOTIFICATION_EMAIL = 'admin-desk@theutopiaresort.in';
    const sent = [];
    setNotificationProviderOverride(async (payload) => {
      sent.push(payload);
      return { provider: 'brevo', messageId: `<brevo-msg-${sent.length}>`, statusCode: 201 };
    });

    // Table Reservation flow
    const resvResult = await dispatchNotification({
      type: 'table_reservation',
      recipient: 'diner@example.com',
      subject: 'Table Reservation Inquiry Received — THE UTOPIA RESORT',
      payload: { reservationId: 'res-101', date: '2027-02-14', time: '20:00', guests: 4 },
    });
    expect(resvResult.delivered).toBe(true);
    expect(resvResult.provider).toBe('brevo');
    expect(resvResult.messageId).toBe('<brevo-msg-1>');
    expect(resvResult.adminNotified).toBe(true);
    expect(sent[0].to).toBe('diner@example.com');
    expect(sent[0].htmlContent).toContain('Table Reservation Inquiry Received');
    expect(sent[0].textContent).toContain('2027-02-14');
    expect(sent[1].to).toBe('admin-desk@theutopiaresort.in');
    expect(sent[1].subject).toContain('[Admin Alert]');

    // Restaurant Order flow
    const orderResult = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'guest@example.com',
      subject: 'Order Received (UTP-FD-009) — THE UTOPIA RESORT',
      payload: { orderReference: 'UTP-FD-009', amount: 890, paymentMethod: 'COD' },
    });
    expect(orderResult.delivered).toBe(true);
    expect(orderResult.messageId).toBe('<brevo-msg-3>');
    expect(sent[2].htmlContent).toContain('UTP-FD-009');
    expect(sent[2].textContent).toContain('890.00');

    // Room Booking flow
    const roomResult = await dispatchNotification({
      type: 'room_booking_received',
      recipient: 'traveler@example.com',
      subject: 'Room Booking Request UTP-RM-007 Received — THE UTOPIA RESORT',
      payload: {
        bookingReference: 'UTP-RM-007',
        roomCategory: 'Suite Room',
        checkIn: '2027-03-10',
        checkOut: '2027-03-12',
      },
    });
    expect(roomResult.delivered).toBe(true);
    expect(roomResult.messageId).toBe('<brevo-msg-5>');
    expect(sent[4].htmlContent).toContain('UTP-RM-007');
    expect(sent[4].textContent).toContain('Suite Room');
    expect(sent.length).toBe(6);
  });

  it('13. suppresses duplicate notifications within the deduplication TTL window', async () => {
    const sent = [];
    setNotificationProviderOverride(async (payload) => {
      sent.push(payload);
      return { provider: 'brevo', messageId: `<dup-msg-${sent.length}>`, statusCode: 201 };
    });

    const first = await dispatchNotification({
      type: 'room_booking_status',
      recipient: 'guest@example.com',
      subject: 'Room Booking Confirmed',
      dedupKey: 'rb-confirm-UTP-RM-100',
      payload: { bookingReference: 'UTP-RM-100', roomCategory: 'Deluxe Room', status: 'Confirmed' },
    });
    expect(first.delivered).toBe(true);
    expect(sent.length).toBe(1);

    const second = await dispatchNotification({
      type: 'room_booking_status',
      recipient: 'guest@example.com',
      subject: 'Room Booking Confirmed',
      dedupKey: 'rb-confirm-UTP-RM-100',
      payload: { bookingReference: 'UTP-RM-100', roomCategory: 'Deluxe Room', status: 'Confirmed' },
    });
    expect(second.skipped).toBe(true);
    expect(second.reason).toBe('duplicate_event');
    expect(second.provider).toBe('dedup');
    expect(sent.length).toBe(1);
  });

  it('14. never throws on Brevo failure so orders/bookings cannot be rolled back or duplicated', async () => {
    setNotificationProviderOverride(async () => {
      throw new Error('Brevo API error (400): Sender email is not verified');
    });

    const result = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'guest@example.com',
      subject: 'Order UTP-FD-FAIL',
      payload: { orderReference: 'UTP-FD-FAIL', amount: 300 },
    });
    expect(result.delivered).toBe(false);
    expect(result.messageId).toBeNull();
    expect(result.error).toContain('Sender email is not verified');
  });

  it('15. strips sensitive fields from admin alerts and switches activeProvider to brevo only when PROTOTYPE_MODE=false', async () => {
    process.env.PROTOTYPE_MODE = 'false';
    process.env.EMAIL_PROVIDER = 'brevo';
    process.env.BREVO_API_KEY = 'xkeysib-live-flag-secret';
    process.env.BREVO_SENDER_EMAIL = 'noreply@theutopiaresort.in';
    process.env.ADMIN_NOTIFICATION_EMAIL = 'admin@theutopiaresort.in';

    const status = getNotificationProviderStatus();
    expect(status.prototypeMode).toBe(false);
    expect(status.allowLiveDelivery).toBe(true);
    expect(status.configuredProvider).toBe('brevo');
    expect(status.activeProvider).toBe('brevo');

    const protoCfg = getPrototypeConfig();
    expect(protoCfg.notifications.mode).toBe('brevo');
    expect(protoCfg.emailOtp.deliveryMode).toBe('supabase_auth_brevo_smtp');
    expect(protoCfg.emailOtp.allowLiveEmail).toBe(true);

    const sent = [];
    setNotificationProviderOverride(async (payload) => {
      sent.push(payload);
      return { provider: 'brevo', messageId: `<sec-msg-${sent.length}>`, statusCode: 201 };
    });

    await dispatchNotification({
      type: 'contact_message',
      recipient: 'visitor@example.com',
      subject: 'Concierge Inquiry',
      payload: {
        message: 'Need suite info',
        otp: '12345678',
        apiKey: 'xkeysib-should-be-stripped',
        token: 'jwt-should-be-stripped',
      },
    });

    expect(sent.length).toBe(2);
    expect(sent[1].htmlContent).not.toContain('12345678');
    expect(sent[1].htmlContent).not.toContain('xkeysib-should-be-stripped');
    expect(sent[1].htmlContent).not.toContain('jwt-should-be-stripped');
  });
});
