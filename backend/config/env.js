import { isPrototypeMode } from './prototypeConfig.js';

export const sanitizeEnvValue = (raw) => {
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

export const getAllowedOrigins = () => {
  const raw = sanitizeEnvValue(process.env.ALLOWED_ORIGINS);
  const configured = raw
    .split(',')
    .map((o) => sanitizeEnvValue(o).replace(/\/$/, ''))
    .filter(Boolean);

  const explicitUrls = [process.env.FRONTEND_URL, process.env.ADMIN_URL]
    .map((u) => sanitizeEnvValue(u).replace(/\/$/, ''))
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

export const resolveMongoUri = (uriOverride) => {
  const direct = sanitizeEnvValue(uriOverride);
  if (direct) return { uri: direct, source: 'override' };

  const primary = sanitizeEnvValue(process.env.MONGODB_URI);
  if (primary) return { uri: primary, source: 'MONGODB_URI' };

  for (const alias of ['MONGO_URI', 'MONGO_URL', 'DATABASE_URL']) {
    const val = sanitizeEnvValue(process.env[alias]);
    if (val) return { uri: val, source: alias };
  }

  return { uri: '', source: null };
};

export const extractUriDatabaseName = (mongoUri) => {
  const clean = sanitizeEnvValue(mongoUri);
  if (!clean) return '';
  const match = clean.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/i);
  if (!match) return '';
  return decodeURIComponent((match[1] || '').trim());
};

export const resolveMongoDbName = (mongoUri) => {
  const explicitEnvDb = sanitizeEnvValue(process.env.MONGODB_DB_NAME);
  if (explicitEnvDb) return explicitEnvDb;

  const uriDb = extractUriDatabaseName(mongoUri);
  if (uriDb) return '';

  if (process.env.NODE_ENV === 'test') return '';
  return isPrototypeMode() ? 'utopia-resort-prototype' : 'utopia-resort';
};

export const validateEnv = () => {
  const missing = [];
  const jwtSecret = sanitizeEnvValue(process.env.JWT_SECRET);
  const { uri: mongoUri } = resolveMongoUri();

  if (!jwtSecret) missing.push('JWT_SECRET');
  if (process.env.NODE_ENV !== 'test' && !mongoUri) {
    missing.push('MONGODB_URI');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'On Render, open Dashboard -> Service -> Environment and set MONGODB_URI (MongoDB Atlas URI for utopia-resort-prototype) and JWT_SECRET.'
    );
  }

  if (process.env.NODE_ENV === 'production' && jwtSecret.length < 24) {
    throw new Error('JWT_SECRET must be at least 24 characters in production.');
  }

  if (process.env.NODE_ENV !== 'test' && mongoUri) {
    if (!/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)) {
      throw new Error(
        'Invalid MONGODB_URI format: connection string must begin with "mongodb://" or "mongodb+srv://".'
      );
    }
    if (/<username>|<password>|<cluster>/i.test(mongoUri)) {
      throw new Error(
        'Invalid MONGODB_URI: contains unreplaced placeholder tokens (<username>, <password>, or <cluster>). Replace with real MongoDB Atlas credentials in Render Environment settings.'
      );
    }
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
