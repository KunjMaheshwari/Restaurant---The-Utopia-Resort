import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { JWT_EXPIRES_IN, JWT_REFRESH_DAYS, PASSWORD_RESET_MINUTES } from '../config/env.js';

const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 10 : 12;
const MAX_ACTIVE_REFRESH_TOKENS = 5;

export const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

export const generateOpaqueToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

export const hashPassword = async (plainPassword) => {
  const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
  return bcrypt.hash(plainPassword, salt);
};

export const verifyPassword = async (plainPassword, hashedPassword) => {
  if (!plainPassword || !hashedPassword) return false;
  return bcrypt.compare(plainPassword, hashedPassword);
};

export const validatePasswordStrength = (password) => {
  const value = String(password || '');
  if (value.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (value.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  return null;
};

export const createAccessToken = (user) => {
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role || 'customer',
      tv: user.tokenVersion || 0,
      jti,
    },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

export const issueRefreshToken = (user) => {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + JWT_REFRESH_DAYS * 24 * 60 * 60 * 1000);

  const activeTokens = (user.refreshTokens || []).filter((t) => t.expiresAt > now);
  activeTokens.push({ tokenHash, expiresAt, createdAt: now });
  user.refreshTokens = activeTokens.slice(-MAX_ACTIVE_REFRESH_TOKENS);

  return rawToken;
};

export const createPasswordResetToken = (user) => {
  const rawToken = generateOpaqueToken(32);
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_MINUTES * 60 * 1000);
  return rawToken;
};

export const createEmailVerificationToken = (user) => {
  const rawToken = generateOpaqueToken(32);
  user.emailVerificationTokenHash = hashToken(rawToken);
  user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return rawToken;
};

export const sanitizeUser = (user) => ({
  id: user._id,
  customerId: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  address: user.address || {},
  role: user.role || 'customer',
  isActive: user.isActive !== false,
  status: user.isActive !== false ? 'active' : 'suspended',
  emailVerified: Boolean(user.emailVerified),
  createdAt: user.createdAt,
  lastLoginAt: user.lastLoginAt || null,
});
