export const getAllowedOrigins = () => {
  const raw = process.env.ALLOWED_ORIGINS || '';
  const configured = raw
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const explicitUrls = [process.env.FRONTEND_URL, process.env.ADMIN_URL]
    .map((u) => (u || '').trim().replace(/\/$/, ''))
    .filter(Boolean);

  const combined = Array.from(new Set([...configured, ...explicitUrls]));
  if (combined.length > 0) return combined;

  return [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
  ];
};

export const validateEnv = () => {
  const missing = [];
  if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');
  if (process.env.NODE_ENV !== 'test' && !process.env.MONGODB_URI) {
    missing.push('MONGODB_URI');
  }
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 24) {
    throw new Error('JWT_SECRET must be at least 24 characters in production.');
  }
};

export const getDeliveryChargeInr = () => {
  const val = Number(process.env.DELIVERY_CHARGE_INR ?? 50);
  return Number.isFinite(val) && val >= 0 ? val : 50;
};

export const getTaxRatePercent = () => {
  const val = Number(process.env.TAX_RATE_PERCENT ?? 0);
  return Number.isFinite(val) && val >= 0 && val <= 50 ? val : 0;
};

export const DELIVERY_CHARGE_INR = getDeliveryChargeInr();
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
export const JWT_REFRESH_DAYS = Math.max(1, Number(process.env.JWT_REFRESH_DAYS || 30));
export const PASSWORD_RESET_MINUTES = Math.max(5, Number(process.env.PASSWORD_RESET_MINUTES || 15));

export const getOtpExpiryMinutes = () => {
  const val = Number(process.env.OTP_EXPIRY_MINUTES ?? 5);
  return Number.isFinite(val) && val >= 1 && val <= 30 ? val : 5;
};

export const getOtpMaxAttempts = () => {
  const val = Number(process.env.OTP_MAX_ATTEMPTS ?? 5);
  return Number.isFinite(val) && val >= 1 && val <= 10 ? Math.floor(val) : 5;
};

export const getOtpResendCooldownSeconds = () => {
  const val = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? 60);
  return Number.isFinite(val) && val >= 0 && val <= 600 ? Math.floor(val) : 60;
};
