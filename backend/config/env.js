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

export const validateEnv = () => {
  if (process.env.NODE_ENV === 'test') return;

  const missing = [];
  if (!sanitizeEnvValue(process.env.DATABASE_URL)) missing.push('DATABASE_URL');
  if (!sanitizeEnvValue(process.env.SUPABASE_URL)) missing.push('SUPABASE_URL');
  if (!sanitizeEnvValue(process.env.SUPABASE_ANON_KEY)) missing.push('SUPABASE_ANON_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Missing required Supabase/PostgreSQL environment variables: ${missing.join(', ')}.`
    );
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
export const isProtoMode = isPrototypeMode;
