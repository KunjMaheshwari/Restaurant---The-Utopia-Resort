import nodemailer from 'nodemailer';
import validator from 'validator';
import { Resend } from 'resend';
import { logger } from '../utils/logger.js';
import { getContactForNotifications, isPrototypeMode } from '../config/prototypeConfig.js';

const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 250;
const DEDUP_TTL_MS = 10 * 60 * 1000;
const recentEventKeys = new Map();

let customResendNotifier = null;

/**
 * Allows automated tests to inject a mock Resend sender (e.g., to verify retries/failure handling).
 */
export const setNotificationResendOverride = (fn) => {
  customResendNotifier = typeof fn === 'function' ? fn : null;
};

export const clearNotificationDedupCache = () => {
  recentEventKeys.clear();
};

const isResendConfigured = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

/**
 * Returns non-secret email notification provider metadata for health/status checks.
 * Never exposes API keys, sender addresses, or SMTP credentials.
 */
export const getNotificationProviderStatus = () => {
  const prototypeMode = isPrototypeMode();
  const resendConfigured = isResendConfigured();
  const smtpConfigured = isSmtpConfigured();
  const configuredProvider = resendConfigured
    ? 'resend'
    : smtpConfigured
      ? 'smtp'
      : 'none';
  const activeProvider = prototypeMode
    ? 'prototype-preview'
    : configuredProvider === 'none'
      ? 'mock-log'
      : configuredProvider;

  return {
    prototypeMode,
    allowLiveDelivery: !prototypeMode,
    deliveryPolicy: prototypeMode ? 'preview_only_prototype_mode' : 'live',
    configuredProvider,
    activeProvider,
    otpProvider: 'supabase_auth',
    resendConfigured,
    smtpConfigured,
  };
};

const maskEmail = (email) => {
  const str = String(email || '').trim();
  const [local, domain] = str.split('@');
  if (!local || !domain) return '[invalid-email]';
  const visible = local.length <= 2 ? local[0] || '*' : `${local[0]}***${local[local.length - 1]}`;
  return `${visible}@${domain}`;
};

const createTransporter = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const renderHeritageEmail = ({ heading, bodyHtml }) => {
  const contact = getContactForNotifications();
  const footerHtml = contact
    ? `<hr style="border:none; border-top:1px solid rgba(198,167,123,0.4); margin:24px 0 16px;" />
        <p style="font-size:12px; color:#705D51; margin:0;">
          ${escapeHtml(contact.address)}<br/>
          Phone: ${escapeHtml(contact.phoneDisplay)} · Email: ${escapeHtml(contact.email)}
        </p>`
    : '';
  return `
  <div style="font-family: 'Manrope', Arial, sans-serif; background:#F5F0E6; padding:32px 16px; color:#211C19;">
    <div style="max-width:580px; margin:0 auto; background:#FBF8F2; border:1px solid #C6A77B; border-radius:8px; overflow:hidden;">
      <div style="background:#211C19; padding:22px 28px; border-bottom:2px solid #D6B77A;">
        <div style="font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#D6B77A;">Sanchi · Madhya Pradesh</div>
        <div style="font-family: Georgia, serif; font-size:24px; color:#F5F0E6; margin-top:4px;">THE UTOPIA RESORT</div>
      </div>
      <div style="padding:28px;">
        <h2 style="font-family: Georgia, serif; color:#49362B; margin:0 0 14px;">${escapeHtml(heading)}</h2>
        <div style="font-size:14px; line-height:1.7; color:#49362B;">${bodyHtml}</div>
        ${footerHtml}
      </div>
    </div>
  </div>
`;
};

const buildTemplateHtml = (type, subject, payload = {}) => {
  const safeRef = escapeHtml(payload.bookingReference || payload.orderReference || payload.orderId || payload.inquiryId || '');
  const safeStatus = escapeHtml(payload.status || '');
  const safeRoom = escapeHtml(payload.roomCategory || '');
  const safeNote = escapeHtml(payload.adminNotes || payload.reason || payload.note || '');
  const safeAmount = payload.amount !== undefined ? `₹${escapeHtml(Number(payload.amount).toFixed(2))}` : '';

  switch (type) {
    case 'room_booking_received':
      return renderHeritageEmail({
        heading: 'Room Booking Request Received',
        bodyHtml: `<p>Your booking request <strong>${safeRef}</strong> for <strong>${safeRoom}</strong> (${escapeHtml(payload.checkIn)} to ${escapeHtml(payload.checkOut)}) has been recorded with status <strong>Pending Confirmation</strong>.</p>${safeNote ? `<p>${safeNote}</p>` : ''}<p>Our reservations desk will confirm availability and notify you by email.</p>`,
      });
    case 'room_booking_status':
      return renderHeritageEmail({
        heading: `Room Booking Update — ${safeStatus}`,
        bodyHtml: `<p>Your room booking <strong>${safeRef}</strong> (${safeRoom}) is now <strong>${safeStatus}</strong>.</p>${safeNote ? `<p><strong>Desk Note:</strong> ${safeNote}</p>` : ''}`,
      });
    case 'room_booking_payment':
      return renderHeritageEmail({
        heading: `Room Booking Payment ${escapeHtml(payload.paymentStatus || '')}`,
        bodyHtml: `<p>Payment status for booking <strong>${safeRef}</strong> has been updated to <strong>${escapeHtml(payload.paymentStatus || '')}</strong>.</p>${safeNote ? `<p><strong>Note:</strong> ${safeNote}</p>` : ''}`,
      });
    case 'order_confirmation':
    case 'upi_order_submitted':
      return renderHeritageEmail({
        heading: 'Food Order Received',
        bodyHtml: `<p>Thank you for ordering from Utopia Pure Vegetarian Restaurant. Reference: <strong>${safeRef}</strong>${safeAmount ? ` · Total: <strong>${safeAmount}</strong>` : ''}.</p><p>Payment Method: <strong>${escapeHtml(payload.paymentMethod || 'COD')}</strong></p>`,
      });
    case 'order_status_update':
    case 'order_cancelled':
      return renderHeritageEmail({
        heading: `Food Order Update — ${safeStatus || 'Cancelled'}`,
        bodyHtml: `<p>Your order <strong>${safeRef}</strong> is now <strong>${safeStatus || 'Cancelled'}</strong>.</p>${safeNote ? `<p><strong>Note:</strong> ${safeNote}</p>` : ''}`,
      });
    case 'upi_payment_verified':
    case 'upi_payment_rejected':
      return renderHeritageEmail({
        heading: type === 'upi_payment_verified' ? 'UPI Payment Verified' : 'UPI Payment Needs Attention',
        bodyHtml: `<p>Order <strong>${safeRef}</strong>${safeAmount ? ` (${safeAmount})` : ''} payment status update.</p>${safeNote ? `<p><strong>Details:</strong> ${safeNote}</p>` : ''}`,
      });
    default:
      return renderHeritageEmail({
        heading: subject,
        bodyHtml: `<p>Thank you for connecting with <strong>THE UTOPIA RESORT</strong>. Your update (${escapeHtml(type)}) has been recorded by our hospitality desk.</p>`,
      });
  }
};

const pruneDedupCache = (now) => {
  if (recentEventKeys.size < 500) return;
  for (const [k, ts] of recentEventKeys.entries()) {
    if (now - ts > DEDUP_TTL_MS) recentEventKeys.delete(k);
  }
};

const executeWithRetry = async (fn, maxRetries = MAX_RETRIES) => {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const value = await fn();
      return { value, attempts: attempt + 1 };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_BASE_DELAY_MS * (attempt + 1)));
      }
    }
  }
  throw lastError;
};

const sendAdminCopy = async ({ sendFn, type, recipient, subject, payload }) => {
  const adminEmail = String(process.env.ADMIN_NOTIFICATION_EMAIL || '').trim();
  if (
    !adminEmail ||
    !validator.isEmail(adminEmail) ||
    adminEmail.toLowerCase() === recipient.toLowerCase() ||
    ['password_reset', 'email_verification'].includes(type)
  ) {
    return;
  }

  const safePayloadJson = escapeHtml(
    JSON.stringify(
      { ...payload, resetUrl: undefined, verifyUrl: undefined, otp: undefined },
      null,
      2
    )
  );
  const adminHtml = renderHeritageEmail({
    heading: `Admin Alert: ${type}`,
    bodyHtml: `<p>Event: <strong>${escapeHtml(type)}</strong></p><pre style="font-size:12px;white-space:pre-wrap;">${safePayloadJson}</pre>`,
  });
  await sendFn({ to: adminEmail, subject: `[Admin Alert] ${subject}`, html: adminHtml }).catch(
    (err) => {
      logger.warn('Admin copy notification failed', { type, error: err.message });
    }
  );
};

/**
 * Unified transactional notification dispatcher.
 * Provider priority when PROTOTYPE_MODE=false:
 *   1. Resend (RESEND_API_KEY + RESEND_FROM_EMAIL)
 *   2. SMTP (SMTP_HOST + SMTP_USER + SMTP_PASS)
 * Fallback (PROTOTYPE_MODE=true or missing credentials):
 *   Safe preview/mock record (never sends real emails, never logs secrets/tokens/OTPs).
 *
 * Never throws: email failures must never abort or corrupt business transactions.
 */
export const dispatchNotification = async ({
  type,
  recipient,
  subject,
  html,
  payload = {},
  dedupKey = null,
  transporterOverride = null,
}) => {
  const normalizedRecipient = String(recipient || '').trim();
  const prototypeActive = isPrototypeMode();

  // Deduplicate repeated status/webhook events within TTL window
  if (dedupKey) {
    const now = Date.now();
    pruneDedupCache(now);
    const seenAt = recentEventKeys.get(dedupKey);
    if (seenAt && now - seenAt < DEDUP_TTL_MS) {
      return {
        type,
        recipientMasked: maskEmail(normalizedRecipient),
        subject,
        delivered: false,
        skipped: true,
        reason: 'duplicate_event',
        provider: 'dedup',
        attempts: 0,
        timestamp: new Date().toISOString(),
      };
    }
    recentEventKeys.set(dedupKey, now);
  }

  const useCustomResend = Boolean(customResendNotifier);
  const useResend = useCustomResend || (!prototypeActive && isResendConfigured());
  const useSmtp = Boolean(transporterOverride) || (!useResend && !prototypeActive && isSmtpConfigured());

  const provider = useResend
    ? 'resend'
    : useSmtp
      ? 'smtp'
      : prototypeActive
        ? 'prototype-preview'
        : 'mock-log';

  const baseRecord = {
    type,
    recipientMasked: maskEmail(normalizedRecipient),
    subject,
    delivered: false,
    provider,
    attempts: 0,
    timestamp: new Date().toISOString(),
  };

  if (!validator.isEmail(normalizedRecipient)) {
    logger.warn('Notification skipped due to invalid recipient email', {
      type,
      recipient: baseRecord.recipientMasked,
    });
    return { ...baseRecord, skipped: true, reason: 'invalid_recipient' };
  }

  if (!useResend && !useSmtp) {
    logger.info('Notification recorded in preview/mock mode (no live email sent)', {
      type,
      provider,
      recipient: baseRecord.recipientMasked,
      subject,
    });
    return baseRecord;
  }

  if (process.env.NODE_ENV === 'test' && !transporterOverride && !useCustomResend) {
    return baseRecord;
  }

  const renderedHtml = html || buildTemplateHtml(type, subject, payload);

  try {
    if (useResend) {
      const from =
        String(process.env.RESEND_FROM_EMAIL || '').trim() ||
        'THE UTOPIA RESORT <onboarding@resend.dev>';
      const sendViaResend = async ({ to, subject: subj, html: body }) => {
        if (customResendNotifier) {
          const r = await customResendNotifier({ from, to, subject: subj, html: body });
          if (r?.error) throw new Error(r.error.message || 'Resend rejected email');
          return r;
        }
        const r = await new Resend(String(process.env.RESEND_API_KEY).trim()).emails.send({
          from,
          to,
          subject: subj,
          html: body,
        });
        if (r?.error) throw new Error(r.error.message || 'Resend rejected email');
        return r;
      };

      const { value, attempts } = await executeWithRetry(
        () => sendViaResend({ to: normalizedRecipient, subject, html: renderedHtml }),
        process.env.NODE_ENV === 'test' ? 1 : MAX_RETRIES
      );

      await sendAdminCopy({ sendFn: sendViaResend, type, recipient: normalizedRecipient, subject, payload });
      return {
        ...baseRecord,
        delivered: true,
        attempts,
        messageId: value?.data?.id || value?.id || null,
      };
    }

    const transporter = transporterOverride || createTransporter();
    const senderEmail = process.env.SMTP_FROM || process.env.SMTP_USER;
    if (!senderEmail) {
      throw new Error('SMTP_FROM or SMTP_USER must be configured for live SMTP delivery.');
    }
    const from = process.env.SMTP_FROM || `THE UTOPIA RESORT <${senderEmail}>`;
    const sendViaSmtp = async ({ to, subject: subj, html: body }) =>
      transporter.sendMail({ from, to, subject: subj, html: body });

    const { attempts } = await executeWithRetry(
      () => sendViaSmtp({ to: normalizedRecipient, subject, html: renderedHtml }),
      process.env.NODE_ENV === 'test' ? 1 : MAX_RETRIES
    );

    await sendAdminCopy({ sendFn: sendViaSmtp, type, recipient: normalizedRecipient, subject, payload });
    return { ...baseRecord, delivered: true, attempts };
  } catch (err) {
    logger.error('Notification delivery failed', {
      type,
      provider,
      recipient: baseRecord.recipientMasked,
      error: err.message,
    });
    return { ...baseRecord, delivered: false, error: err.message };
  }
};
