import { Resend } from 'resend';
import { isPrototypeMode } from '../config/prototypeConfig.js';

/**
 * In-memory mock OTP delivery store used ONLY in Prototype Mode / local development / automated tests.
 * Never exposed in public API responses and never logged to stdout/stderr.
 */
const mockOtpDeliveryStore = new Map();

let customResendSender = null;

/**
 * Allows automated tests to inject a mock Resend sender (e.g., to simulate provider failures).
 */
export const setResendSenderOverride = (fn) => {
  customResendSender = typeof fn === 'function' ? fn : null;
};

export const getLastMockOtpForDev = (email) => {
  const normalized = String(email || '').trim().toLowerCase();
  return mockOtpDeliveryStore.get(normalized) || null;
};

export const clearMockOtpStore = () => {
  mockOtpDeliveryStore.clear();
};

export const isLiveResendConfigured = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL);

export const buildOtpEmailContent = ({ otp, expiryMinutes = 5 }) => {
  const safeMinutes = Number(expiryMinutes) || 5;
  const subject = 'Your Sign-In Verification Code — THE UTOPIA RESORT';

  const text = [
    'THE UTOPIA RESORT · Sanchi, Madhya Pradesh',
    '',
    'Your one-time verification code is:',
    '',
    `    ${otp}`,
    '',
    `This code expires in ${safeMinutes} minutes and can only be used once.`,
    '',
    'Security Notice:',
    'Never share this code with anyone. Staff at The Utopia Resort will never ask you for your OTP by phone, WhatsApp, or email.',
    'If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f1e9;font-family:Georgia,'Times New Roman',serif;color:#2b211c;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fffdf9;border:1px solid #d9c5a7;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:#3e2723;padding:24px 28px;text-align:center;">
              <div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#e5cfa8;font-family:Arial,sans-serif;font-weight:700;">
                Sanchi · Madhya Pradesh
              </div>
              <div style="font-size:22px;color:#fff8ee;margin-top:6px;letter-spacing:0.06em;">
                THE UTOPIA RESORT
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0 0 12px;font-size:16px;color:#2b211c;font-weight:600;">
                Email Verification Code
              </p>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#5c4a3e;">
                Use the one-time 6-digit code below to sign in securely to your guest account at The Utopia Resort.
              </p>
              <div style="background:#f9f4eb;border:1px dashed #c6a77b;border-radius:10px;padding:18px;text-align:center;margin:0 0 24px;">
                <span style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#3e2723;">
                  ${otp}
                </span>
              </div>
              <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#5c4a3e;">
                This code expires in <strong>${safeMinutes} minutes</strong> and can only be used once.
              </p>
              <div style="background:#fff4f2;border-left:3px solid #9b2c2c;padding:12px 14px;border-radius:4px;font-size:12px;line-height:1.55;color:#742a2a;">
                <strong>Security Warning:</strong> Never share this code with anyone. The Utopia Resort staff will never ask for your verification code. If you did not request this sign-in, please ignore this email.
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#f6f1e9;padding:16px 28px;text-align:center;font-family:Arial,sans-serif;font-size:11px;color:#7a685b;">
              THE UTOPIA RESORT · Pure Vegetarian Dining &amp; Heritage Hospitality
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
};

/**
 * Sends a transactional OTP email via Resend.
 * In PROTOTYPE_MODE=true, real emails are never sent; instead, a safe mock delivery is recorded
 * in memory (never logged, never returned in public API responses).
 */
export const sendOtpEmail = async ({ to, otp, expiryMinutes = 5 }) => {
  const recipient = String(to || '').trim().toLowerCase();
  const { subject, text, html } = buildOtpEmailContent({ otp, expiryMinutes });

  if (isPrototypeMode()) {
    mockOtpDeliveryStore.set(recipient, {
      email: recipient,
      otp,
      expiryMinutes,
      subject,
      deliveredAt: new Date().toISOString(),
      mode: 'prototype-mock',
    });
    return {
      delivered: true,
      mode: 'prototype-mock',
      provider: 'mock',
    };
  }

  const fromEmail = String(process.env.RESEND_FROM_EMAIL || '').trim();
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();

  if (!customResendSender && (!apiKey || !fromEmail)) {
    const err = new Error('Email OTP delivery provider is not configured.');
    err.code = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  try {
    const payload = {
      from: fromEmail || 'THE UTOPIA RESORT <no-reply@theutopiaresort.com>',
      to: recipient,
      subject,
      html,
      text,
    };

    const result = customResendSender
      ? await customResendSender(payload)
      : await new Resend(apiKey).emails.send(payload);

    if (result?.error) {
      const err = new Error('Transactional email provider rejected the delivery request.');
      err.code = 'EMAIL_PROVIDER_FAILED';
      throw err;
    }

    return {
      delivered: true,
      mode: 'resend',
      provider: 'resend',
      messageId: result?.data?.id || result?.id || null,
    };
  } catch (error) {
    if (error.code === 'EMAIL_PROVIDER_NOT_CONFIGURED' || error.code === 'EMAIL_PROVIDER_FAILED') {
      throw error;
    }
    const wrapped = new Error('Unable to deliver verification email at this time.');
    wrapped.code = 'EMAIL_PROVIDER_FAILED';
    throw wrapped;
  }
};
