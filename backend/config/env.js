export const getAllowedOrigins = () => {
  const raw = process.env.ALLOWED_ORIGINS || '';
  const configured = raw
    .split(',')
    .map((o) => o.trim())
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

export const DELIVERY_CHARGE_INR = Number(process.env.DELIVERY_CHARGE_INR || 50);
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
