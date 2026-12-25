export const OTP_COOLDOWN_SECONDS = 60;
export const CUSTOMER_OTP_COOLDOWN_KEY = 'utopia_otp_cooldown_until';

const parseRetrySeconds = (message) => {
  const match = String(message || '').match(/(?:after|in|wait)\s+(\d+)\s*second/i);
  if (!match) return 0;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : 0;
};

/**
 * Classifies Supabase Auth OTP request errors so users receive actionable feedback
 * and appropriate cooldown timers without ever retrying automatically or exposing secrets.
 */
export const classifyOtpError = (error) => {
  const rawCode = String(error?.code || error?.error_code || '').toLowerCase();
  const status = Number(error?.status || error?.statusCode || 0);
  const rawMessage = String(error?.message || error?.msg || '');
  const lower = rawMessage.toLowerCase();

  // 1. Per-user OTP cooldown (e.g. "For security purposes, you can only request this after 45 seconds.")
  const parsedSeconds = parseRetrySeconds(rawMessage);
  if (parsedSeconds > 0 || lower.includes('only request this after') || lower.includes('cooldown')) {
    const retryAfterSeconds = parsedSeconds || OTP_COOLDOWN_SECONDS;
    return {
      kind: 'user_cooldown',
      code: rawCode || 'otp_cooldown',
      isRateLimit: true,
      retryAfterSeconds,
      message: `Please wait ${retryAfterSeconds}s before requesting another verification code.`,
    };
  }

  // 2. Project-wide email send rate limit
  if (
    rawCode === 'over_email_send_rate_limit' ||
    lower.includes('email rate limit exceeded') ||
    lower.includes('email send rate limit')
  ) {
    return {
      kind: 'over_email_send_rate_limit',
      code: 'over_email_send_rate_limit',
      isRateLimit: true,
      retryAfterSeconds: OTP_COOLDOWN_SECONDS,
      message:
        'The email sending limit for this app has been reached temporarily. Please wait before trying again — do not resubmit repeatedly.',
    };
  }

  // 3. Per-IP / request rate limit
  if (
    rawCode === 'over_request_rate_limit' ||
    lower.includes('request rate limit') ||
    lower.includes('too many requests') ||
    status === 429
  ) {
    return {
      kind: 'over_request_rate_limit',
      code: 'over_request_rate_limit',
      isRateLimit: true,
      retryAfterSeconds: OTP_COOLDOWN_SECONDS,
      message:
        'Too many authentication requests were sent from your connection. Please wait a minute before trying again.',
    };
  }

  // 4. SMTP / email provider errors
  if (
    rawCode === 'unexpected_failure' ||
    lower.includes('error sending') ||
    lower.includes('smtp') ||
    lower.includes('mail') ||
    status >= 500
  ) {
    return {
      kind: 'smtp_error',
      code: rawCode || 'smtp_error',
      isRateLimit: false,
      retryAfterSeconds: 0,
      message:
        'Unable to deliver the verification email right now due to an email service error. Please try again shortly.',
    };
  }

  return {
    kind: 'auth_error',
    code: rawCode || 'auth_error',
    isRateLimit: false,
    retryAfterSeconds: 0,
    message: rawMessage || 'Unable to send verification code. Please try again.',
  };
};

export const readCooldownRemaining = (storageKey) => {
  try {
    const raw = Number(localStorage.getItem(storageKey) || 0);
    if (!Number.isFinite(raw) || raw <= Date.now()) return 0;
    return Math.ceil((raw - Date.now()) / 1000);
  } catch {
    return 0;
  }
};

export const saveCooldownUntil = (storageKey, seconds = OTP_COOLDOWN_SECONDS) => {
  const safeSeconds = Math.max(0, Math.min(Number(seconds) || OTP_COOLDOWN_SECONDS, 3600));
  const until = Date.now() + safeSeconds * 1000;
  try {
    localStorage.setItem(storageKey, String(until));
  } catch {
    // Ignore storage quota/privacy mode failures; in-memory state still enforces cooldown.
  }
  return safeSeconds;
};
