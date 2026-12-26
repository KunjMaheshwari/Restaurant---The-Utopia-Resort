import validator from 'validator';
import { logger } from '../utils/logger.js';
import { getContactForNotifications, isPrototypeMode } from '../config/prototypeConfig.js';
import { getPrisma, isPostgresConfigured } from '../config/prisma.js';
import { getBrevoProviderConfig, sendBrevoEmail } from './email/brevoProvider.js';

const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 250;
const DEDUP_TTL_MS = 10 * 60 * 1000;
const recentEventKeys = new Map();

let customProviderOverride = null;

/**
 * Allows automated tests to inject a mock email transport without making live Brevo API calls.
 */
export const setNotificationProviderOverride = (fn) => {
  customProviderOverride = typeof fn === 'function' ? fn : null;
};

export const clearNotificationDedupCache = () => {
  recentEventKeys.clear();
};

/**
 * Returns non-secret email notification provider metadata for health/status checks.
 * Never exposes API keys, sender addresses, or admin emails.
 */
export const getNotificationProviderStatus = () => {
  const prototypeMode = isPrototypeMode();
  const brevo = getBrevoProviderConfig();
  const configuredProvider = brevo.configured ? 'brevo' : 'none';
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
    brevoConfigured: brevo.configured,
    senderConfigured: brevo.senderEmailValid,
  };
};

const maskEmail = (email) => {
  const str = String(email || '').trim();
  const [local, domain] = str.split('@');
  if (!local || !domain) return '[invalid-email]';
  const visible = local.length <= 2 ? local[0] || '*' : `${local[0]}***${local[local.length - 1]}`;
  return `${visible}@${domain}`;
};

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const htmlToPlainText = (html) =>
  String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|pre)>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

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
  const safeRef = escapeHtml(
    payload.bookingReference ||
      payload.orderReference ||
      payload.orderId ||
      payload.reservationId ||
      payload.inquiryId ||
      ''
  );
  const safeStatus = escapeHtml(payload.status || '');
  const safeRoom = escapeHtml(payload.roomCategory || '');
  const safeNote = escapeHtml(payload.adminNotes || payload.reason || payload.note || '');
  const safeAmount =
    payload.amount !== undefined && Number.isFinite(Number(payload.amount))
      ? `₹${escapeHtml(Number(payload.amount).toFixed(2))}`
      : '';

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
    case 'table_reservation':
      return renderHeritageEmail({
        heading: 'Table Reservation Inquiry Received',
        bodyHtml: `<p>Your dining reservation inquiry${safeRef ? ` (<strong>${safeRef}</strong>)` : ''} for <strong>${escapeHtml(payload.guests || '')}</strong> guest(s) on <strong>${escapeHtml(payload.date || '')}</strong> at <strong>${escapeHtml(payload.time || '')}</strong> has been received.</p><p>Our restaurant desk will review availability and confirm with you shortly.</p>`,
      });
    case 'table_reservation_status':
    case 'table_reservation_cancelled':
      return renderHeritageEmail({
        heading: `Table Reservation Update — ${safeStatus || 'Cancelled'}`,
        bodyHtml: `<p>Your table reservation${safeRef ? ` (<strong>${safeRef}</strong>)` : ''} for <strong>${escapeHtml(payload.date || '')}</strong>${payload.time ? ` at <strong>${escapeHtml(payload.time)}</strong>` : ''} is now <strong>${safeStatus || 'Cancelled'}</strong>.</p>${safeNote ? `<p><strong>Note:</strong> ${safeNote}</p>` : ''}`,
      });
    case 'order_confirmation':
    case 'upi_order_submitted':
      return renderHeritageEmail({
        heading: 'Food Order Received',
        bodyHtml: `<p>Thank you for ordering from Utopia Pure Vegetarian Restaurant. Reference: <strong>${safeRef}</strong>${safeAmount ? ` · Total: <strong>${safeAmount}</strong>` : ''}.</p><p>Payment Method: <strong>${escapeHtml(payload.paymentMethod || 'COD')}</strong></p>`,
      });
    case 'order_paid':
      return renderHeritageEmail({
        heading: 'Order Payment Received',
        bodyHtml: `<p>Payment for order <strong>${safeRef}</strong>${safeAmount ? ` (<strong>${safeAmount}</strong>)` : ''} has been recorded.</p>`,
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
        heading:
          type === 'upi_payment_verified'
            ? 'UPI Payment Verified'
            : 'UPI Payment Needs Attention',
        bodyHtml: `<p>Order <strong>${safeRef}</strong>${safeAmount ? ` (${safeAmount})` : ''} payment status update.</p>${safeNote ? `<p><strong>Details:</strong> ${safeNote}</p>` : ''}`,
      });
    case 'event_inquiry':
    case 'event_inquiry_status':
      return renderHeritageEmail({
        heading:
          type === 'event_inquiry'
            ? 'Event & Celebration Inquiry Received'
            : `Event Inquiry Update — ${safeStatus}`,
        bodyHtml: `<p>Your celebration inquiry${safeRef ? ` (<strong>${safeRef}</strong>)` : ''} has been ${type === 'event_inquiry' ? 'recorded by our events desk' : `updated to <strong>${safeStatus}</strong>`}.</p>${safeNote ? `<p><strong>Note:</strong> ${safeNote}</p>` : ''}`,
      });
    case 'contact_message':
      return renderHeritageEmail({
        heading: 'Concierge Message Received',
        bodyHtml: `<p>Thank you for contacting <strong>THE UTOPIA RESORT</strong>. Our hospitality desk has recorded your inquiry and will respond shortly.</p>`,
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

const persistNotificationDiagnostic = async ({
  type,
  recipientMasked,
  subject,
  dedupKey,
  provider,
  delivered,
  messageId,
  errorMessage,
}) => {
  if (process.env.NODE_ENV === 'test' || !isPostgresConfigured()) return;
  try {
    const prisma = getPrisma();
    await prisma.notification.create({
      data: {
        eventType: String(type || 'unknown').slice(0, 60),
        channel: 'email',
        recipientMasked: String(recipientMasked || '').slice(0, 160),
        subject: String(subject || '').slice(0, 200),
        dedupKey: dedupKey ? String(dedupKey).slice(0, 160) : null,
        status: delivered ? 'sent' : errorMessage ? 'failed' : 'pending',
        provider: String(provider || 'brevo').slice(0, 32),
        providerMessageId: messageId ? String(messageId).slice(0, 120) : null,
        errorMessage: errorMessage ? String(errorMessage).slice(0, 400) : '',
        sentAt: delivered ? new Date() : null,
      },
    });
  } catch (err) {
    logger.warn('Failed to persist notification diagnostic record', {
      type,
      error: err.message,
    });
  }
};

const sendAdminCopy = async ({ sendFn, type, recipient, subject, payload }) => {
  const adminEmail = String(process.env.ADMIN_NOTIFICATION_EMAIL || '').trim();
  if (
    !adminEmail ||
    !validator.isEmail(adminEmail) ||
    adminEmail.toLowerCase() === recipient.toLowerCase() ||
    ['password_reset', 'email_verification'].includes(type)
  ) {
    return { sent: false, skipped: true };
  }

  const sanitizedPayload = {
    ...payload,
    resetUrl: undefined,
    verifyUrl: undefined,
    otp: undefined,
    token: undefined,
    apiKey: undefined,
    password: undefined,
  };
  const safePayloadJson = escapeHtml(JSON.stringify(sanitizedPayload, null, 2));
  const adminHtml = renderHeritageEmail({
    heading: `Admin Alert: ${type}`,
    bodyHtml: `<p>Event: <strong>${escapeHtml(type)}</strong></p><pre style="font-size:12px;white-space:pre-wrap;">${safePayloadJson}</pre>`,
  });
  const adminText = htmlToPlainText(adminHtml);

  try {
    const res = await sendFn({
      to: adminEmail,
      subject: `[Admin Alert] ${subject}`,
      htmlContent: adminHtml,
      textContent: adminText,
      tags: ['admin-alert', String(type || 'event')],
    });
    return { sent: true, messageId: res?.messageId || null };
  } catch (err) {
    logger.warn('Admin copy notification failed', { type, error: err.message });
    return { sent: false, error: err.message };
  }
};

/**
 * Unified transactional notification dispatcher.
 * Active live provider when PROTOTYPE_MODE=false:
 *   - Brevo Transactional Email API (EMAIL_PROVIDER=brevo + BREVO_API_KEY + BREVO_SENDER_EMAIL)
 * Fallback (PROTOTYPE_MODE=true or missing credentials):
 *   - Safe preview/mock record (never sends real emails, never logs secrets/tokens/OTPs).
 *
 * Never throws: email failures must never abort or corrupt business transactions.
 */
export const dispatchNotification = async ({
  type,
  recipient,
  subject,
  html,
  text,
  payload = {},
  dedupKey = null,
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

  const useCustomProvider = Boolean(customProviderOverride);
  const brevoCfg = getBrevoProviderConfig();
  const useBrevo = useCustomProvider || (!prototypeActive && brevoCfg.configured);

  const provider = useBrevo
    ? 'brevo'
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
    messageId: null,
    timestamp: new Date().toISOString(),
  };

  if (!validator.isEmail(normalizedRecipient)) {
    logger.warn('Notification skipped due to invalid recipient email', {
      type,
      recipient: baseRecord.recipientMasked,
    });
    return { ...baseRecord, skipped: true, reason: 'invalid_recipient' };
  }

  if (!useBrevo) {
    logger.info('Notification recorded in preview/mock mode (no live email sent)', {
      type,
      provider,
      recipient: baseRecord.recipientMasked,
      subject,
    });
    await persistNotificationDiagnostic({
      type,
      recipientMasked: baseRecord.recipientMasked,
      subject,
      dedupKey,
      provider,
      delivered: false,
      messageId: null,
      errorMessage: '',
    });
    return { ...baseRecord, preview: prototypeActive };
  }

  // Never trigger live external network calls during automated test runs unless explicitly mocked
  if (process.env.NODE_ENV === 'test' && !useCustomProvider) {
    return baseRecord;
  }

  const renderedHtml = html || buildTemplateHtml(type, subject, payload);
  const renderedText = text || htmlToPlainText(renderedHtml);

  const sendViaBrevo = async ({
    to,
    subject: subj,
    htmlContent,
    textContent,
    tags = [String(type || 'transactional')],
  }) => {
    if (customProviderOverride) {
      const r = await customProviderOverride({
        to,
        subject: subj,
        htmlContent,
        textContent,
        tags,
      });
      if (r?.error) throw new Error(r.error.message || String(r.error));
      return r;
    }
    return sendBrevoEmail({
      to,
      subject: subj,
      htmlContent,
      textContent,
      tags,
    });
  };

  try {
    const { value, attempts } = await executeWithRetry(
      () =>
        sendViaBrevo({
          to: normalizedRecipient,
          subject,
          htmlContent: renderedHtml,
          textContent: renderedText,
          tags: [String(type || 'transactional')],
        }),
      process.env.NODE_ENV === 'test' ? 1 : MAX_RETRIES
    );

    const messageId = value?.messageId || value?.data?.messageId || value?.id || null;
    const adminCopy = await sendAdminCopy({
      sendFn: sendViaBrevo,
      type,
      recipient: normalizedRecipient,
      subject,
      payload,
    });

    await persistNotificationDiagnostic({
      type,
      recipientMasked: baseRecord.recipientMasked,
      subject,
      dedupKey,
      provider: 'brevo',
      delivered: true,
      messageId,
      errorMessage: '',
    });

    return {
      ...baseRecord,
      delivered: true,
      attempts,
      messageId,
      adminNotified: Boolean(adminCopy?.sent),
    };
  } catch (err) {
    logger.error('Notification delivery failed', {
      type,
      provider,
      recipient: baseRecord.recipientMasked,
      error: err.message,
    });
    await persistNotificationDiagnostic({
      type,
      recipientMasked: baseRecord.recipientMasked,
      subject,
      dedupKey,
      provider: 'brevo',
      delivered: false,
      messageId: null,
      errorMessage: err.message,
    });
    return { ...baseRecord, delivered: false, error: err.message };
  }
};
