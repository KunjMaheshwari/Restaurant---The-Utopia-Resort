import crypto from 'crypto';
import {
  getOtpExpiryMinutes,
  getOtpMaxAttempts,
  getOtpResendCooldownSeconds,
} from '../config/env.js';

export const OTP_REGEX = /^\d{6}$/;

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

export const getOtpConfig = () => ({
  expiryMinutes: getOtpExpiryMinutes(),
  maxAttempts: getOtpMaxAttempts(),
  resendCooldownSeconds: getOtpResendCooldownSeconds(),
});

/**
 * Generates a cryptographically secure 6-digit numeric OTP (100000 - 999999).
 */
export const generateSixDigitOtp = () => String(crypto.randomInt(100000, 1000000));

const getOtpHashKey = () => {
  const key = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (!key) {
    throw new Error('OTP hashing secret is not configured.');
  }
  return key;
};

/**
 * Computes a keyed HMAC-SHA256 digest bound to both normalized email and OTP.
 */
export const hashOtp = (email, otp) => {
  const normalized = normalizeEmail(email);
  return crypto
    .createHmac('sha256', getOtpHashKey())
    .update(`${normalized}:${String(otp).trim()}`)
    .digest('hex');
};

/**
 * Constant-time OTP hash verification to prevent timing side-channel attacks.
 */
export const verifyOtpHash = (email, otp, expectedHash) => {
  if (!expectedHash || typeof expectedHash !== 'string') return false;
  const candidateHash = hashOtp(email, otp);
  const a = Buffer.from(candidateHash, 'utf8');
  const b = Buffer.from(expectedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

/**
 * Derives a clean default customer display name from an email address when
 * auto-provisioning a new customer account via Email OTP.
 */
export const deriveCustomerNameFromEmail = (email) => {
  const localPart = normalizeEmail(email).split('@')[0] || '';
  const cleaned = localPart
    .replace(/[._+-]+/g, ' ')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .replace(/\s+/g, ' ');

  if (cleaned.length < 2) {
    return 'Valued Guest';
  }

  return cleaned
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
    .slice(0, 80);
};
