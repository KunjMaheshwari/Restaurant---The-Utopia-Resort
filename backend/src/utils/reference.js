import crypto from 'crypto';

const formatUtcDateStamp = (date = new Date()) => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
};

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomCode = (length = 6) => {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
};

export const generateBookingReference = (date = new Date()) =>
  `UTP-RM-${formatUtcDateStamp(date)}-${randomCode(6)}`;

export const generateOrderReference = (date = new Date()) =>
  `UTP-FD-${formatUtcDateStamp(date)}-${randomCode(6)}`;
