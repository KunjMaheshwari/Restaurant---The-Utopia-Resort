import nodemailer from 'nodemailer';
import validator from 'validator';
import { logger } from '../utils/logger.js';
import { DEMO_CONTACT, isPrototypeMode } from '../config/prototypeConfig.js';

const MAX_SMTP_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 300;

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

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

const renderHeritageEmail = ({ heading, bodyHtml }) => `
  <div style="font-family: 'Manrope', Arial, sans-serif; background:#F5F0E6; padding:32px 16px; color:#211C19;">
    <div style="max-width:580px; margin:0 auto; background:#FBF8F2; border:1px solid #C6A77B; border-radius:8px; overflow:hidden;">
      <div style="background:#211C19; padding:22px 28px; border-bottom:2px solid #D6B77A;">
        <div style="font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#D6B77A;">Bhopal Vidisha Highway · Sanchi · MP</div>
        <div style="font-family: Georgia, serif; font-size:24px; color:#F5F0E6; margin-top:4px;">THE UTOPIA RESORT</div>
      </div>
      <div style="padding:28px;">
        <h2 style="font-family: Georgia, serif; color:#49362B; margin:0 0 14px;">${escapeHtml(heading)}</h2>
        <div style="font-size:14px; line-height:1.7; color:#49362B;">${bodyHtml}</div>
        <hr style="border:none; border-top:1px solid rgba(198,167,123,0.4); margin:24px 0 16px;" />
        <p style="font-size:12px; color:#705D51; margin:0;">
          ${escapeHtml(DEMO_CONTACT.address)}<br/>
          Phone: ${escapeHtml(DEMO_CONTACT.phoneDisplay)} · Email: ${escapeHtml(DEMO_CONTACT.email)}
        </p>
      </div>
    </div>
  </div>
`;

const sendWithRetry = async (transporter, mailOptions, maxRetries = MAX_SMTP_RETRIES) => {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      await transporter.sendMail(mailOptions);
      return { sent: true, attempts: attempt + 1 };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = RETRY_BASE_DELAY_MS * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
};

/**
 * Dispatches a hospitality email notification.
 * - Validates recipient email before attempting delivery.
 * - Never throws (email failure must never corrupt or abort business transactions).
 * - Never logs sensitive tokens, reset URLs, or raw personal customer data.
 */
export const dispatchNotification = async ({
  type,
  recipient,
  subject,
  html,
  payload = {},
  transporterOverride = null,
}) => {
  const normalizedRecipient = String(recipient || '').trim();
  const prototypeActive = isPrototypeMode();
  const configured = Boolean(transporterOverride) || (!prototypeActive && isSmtpConfigured());

  const baseRecord = {
    type,
    recipientMasked: maskEmail(normalizedRecipient),
    subject,
    delivered: false,
    provider: transporterOverride ? 'smtp' : prototypeActive ? 'prototype-preview' : configured ? 'smtp' : 'mock-log',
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

  if (!configured || (process.env.NODE_ENV === 'test' && !transporterOverride)) {
    logger.info('Notification recorded in preview/mock mode (no live email sent)', {
      type,
      provider: baseRecord.provider,
      recipient: baseRecord.recipientMasked,
      subject,
    });
    return baseRecord;
  }

  try {
    const transporter = transporterOverride || createTransporter();
    const from = process.env.SMTP_FROM || `THE UTOPIA RESORT <${process.env.SMTP_USER || DEMO_CONTACT.email}>`;
    const renderedHtml =
      html ||
      renderHeritageEmail({
        heading: subject,
        bodyHtml: `<p>Thank you for connecting with <strong>THE UTOPIA RESORT</strong>. Your request (${escapeHtml(type)}) has been received by our hospitality desk.</p>`,
      });

    const sendResult = await sendWithRetry(
      transporter,
      { from, to: normalizedRecipient, subject, html: renderedHtml },
      process.env.NODE_ENV === 'test' ? 1 : MAX_SMTP_RETRIES
    );

    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
    if (
      adminEmail &&
      validator.isEmail(adminEmail) &&
      adminEmail.toLowerCase() !== normalizedRecipient.toLowerCase() &&
      !['password_reset', 'email_verification'].includes(type)
    ) {
      const safePayloadJson = escapeHtml(
        JSON.stringify({ ...payload, resetUrl: undefined, verifyUrl: undefined }, null, 2)
      );
      await transporter
        .sendMail({
          from,
          to: adminEmail,
          subject: `[Admin Alert] ${subject}`,
          html: renderHeritageEmail({
            heading: `New ${type} notification`,
            bodyHtml: `<p>Event: ${escapeHtml(type)}</p><pre style="font-size:12px;">${safePayloadJson}</pre>`,
          }),
        })
        .catch((err) => {
          logger.warn('Admin copy notification failed', { type, error: err.message });
        });
    }

    return { ...baseRecord, delivered: true, attempts: sendResult.attempts };
  } catch (err) {
    logger.error('Notification SMTP delivery failed', {
      type,
      recipient: baseRecord.recipientMasked,
      error: err.message,
    });
    return { ...baseRecord, delivered: false, error: err.message };
  }
};
