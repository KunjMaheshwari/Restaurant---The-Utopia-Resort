import validator from 'validator';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const DEFAULT_SENDER_NAME = 'The Utopia Resort';
const DEFAULT_TIMEOUT_MS = 10000;
const MIN_TIMEOUT_MS = 1000;
const MAX_TIMEOUT_MS = 30000;

const sanitize = (raw) => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const parseTimeoutMs = (raw) => {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return DEFAULT_TIMEOUT_MS;
  return Math.min(Math.max(Math.round(num), MIN_TIMEOUT_MS), MAX_TIMEOUT_MS);
};

/**
 * Returns non-secret Brevo provider configuration diagnostics.
 * Never returns API keys or raw sender email addresses.
 */
export const getBrevoProviderConfig = () => {
  const configuredName = sanitize(process.env.EMAIL_PROVIDER).toLowerCase() || 'brevo';
  const apiKey = sanitize(process.env.BREVO_API_KEY);
  const senderEmail = sanitize(process.env.BREVO_SENDER_EMAIL);
  const senderName = sanitize(process.env.BREVO_SENDER_NAME) || DEFAULT_SENDER_NAME;
  const timeoutMs = parseTimeoutMs(process.env.BREVO_TIMEOUT_MS);

  const apiKeyConfigured = Boolean(apiKey);
  const senderEmailConfigured = Boolean(senderEmail);
  const senderEmailValid = senderEmailConfigured && validator.isEmail(senderEmail);
  const isBrevoSelected = configuredName === 'brevo';

  return {
    provider: configuredName,
    isBrevoSelected,
    apiKeyConfigured,
    senderEmailConfigured,
    senderEmailValid,
    senderNameConfigured: Boolean(senderName),
    configured: isBrevoSelected && apiKeyConfigured && senderEmailValid,
    timeoutMs,
  };
};

/**
 * Sends a single transactional email through the official Brevo v3 REST API.
 * Strictly backend-only. Never logs or returns API keys.
 */
export const sendBrevoEmail = async ({
  to,
  toName = '',
  subject,
  htmlContent,
  textContent,
  tags = [],
  timeoutMs,
  fetchImpl = globalThis.fetch,
}) => {
  const providerName = sanitize(process.env.EMAIL_PROVIDER).toLowerCase() || 'brevo';
  if (providerName !== 'brevo') {
    throw new Error(`Unsupported EMAIL_PROVIDER "${providerName}". Expected "brevo".`);
  }

  const apiKey = sanitize(process.env.BREVO_API_KEY);
  if (!apiKey) {
    throw new Error('Brevo API key (BREVO_API_KEY) is not configured.');
  }

  const senderEmail = sanitize(process.env.BREVO_SENDER_EMAIL);
  if (!senderEmail || !validator.isEmail(senderEmail)) {
    throw new Error('Brevo sender email (BREVO_SENDER_EMAIL) is missing or invalid.');
  }

  const senderName = sanitize(process.env.BREVO_SENDER_NAME) || DEFAULT_SENDER_NAME;

  const recipientEmail = sanitize(to);
  if (!recipientEmail || !validator.isEmail(recipientEmail)) {
    throw new Error('Invalid recipient email address.');
  }

  const cleanSubject = String(subject || '').trim();
  if (!cleanSubject) {
    throw new Error('Email subject is required.');
  }

  const cleanHtml = String(htmlContent || '').trim();
  const cleanText = String(textContent || '').trim();
  if (!cleanHtml && !cleanText) {
    throw new Error('Email content (HTML or plain text) is required.');
  }

  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch implementation is unavailable for Brevo API request.');
  }

  const effectiveTimeoutMs =
    typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
      ? timeoutMs
      : parseTimeoutMs(process.env.BREVO_TIMEOUT_MS);

  const payload = {
    sender: {
      name: senderName,
      email: senderEmail,
    },
    to: [
      {
        email: recipientEmail,
        ...(sanitize(toName) ? { name: sanitize(toName) } : {}),
      },
    ],
    subject: cleanSubject,
    ...(cleanHtml ? { htmlContent: cleanHtml } : {}),
    ...(cleanText ? { textContent: cleanText } : {}),
    ...(Array.isArray(tags) && tags.length > 0 ? { tags: tags.slice(0, 5) } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeoutMs);

  try {
    const response = await fetchImpl(BREVO_API_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      const apiMessage =
        (body && (body.message || body.error || body.code)) ||
        `HTTP ${response.status}`;
      throw new Error(`Brevo API error (${response.status}): ${apiMessage}`);
    }

    return {
      provider: 'brevo',
      messageId: body?.messageId || body?.messageIds?.[0] || null,
      statusCode: response.status,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Brevo email request timed out after ${effectiveTimeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
};
