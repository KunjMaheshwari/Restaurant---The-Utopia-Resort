import crypto from 'crypto';

/**
 * Deterministic UUIDv5-style generator derived from a namespace and legacy MongoDB ObjectId.
 * Guarantees idempotent migrations and preserves cross-table foreign key relationships
 * across repeated dry-run and execute passes.
 */
const MIGRATION_NAMESPACE = 'utopia-resort-mongo-to-supabase-v1';

export const deterministicUuid = (entityType, legacyId) => {
  const hash = crypto
    .createHash('sha1')
    .update(`${MIGRATION_NAMESPACE}:${entityType}:${String(legacyId || '')}`)
    .digest();

  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50; // version 5
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant

  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
};

export const mapOrderStatus = (raw) => {
  const val = String(raw || '').trim();
  const map = {
    Pending: 'Pending',
    Confirmed: 'Confirmed',
    Preparing: 'Preparing',
    Ready: 'Ready',
    'Out for Delivery': 'OutForDelivery',
    'Out for delivery': 'OutForDelivery',
    'Food Processing': 'Preparing',
    Delivered: 'Delivered',
    Cancelled: 'Cancelled',
  };
  return map[val] || 'Pending';
};

export const mapPaymentStatus = (raw) => {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'submitted') return 'Submitted';
  if (val === 'verified' || val === 'paid') return 'Verified';
  if (val === 'rejected' || val === 'failed') return 'Rejected';
  if (val === 'refunded') return 'Refunded';
  return 'Pending';
};

export const mapBookingStatus = (raw) => {
  const val = String(raw || '').trim();
  const map = {
    Pending: 'Pending',
    Confirmed: 'Confirmed',
    Rejected: 'Rejected',
    Cancelled: 'Cancelled',
    'Checked In': 'CheckedIn',
    'Checked Out': 'CheckedOut',
    Completed: 'Completed',
  };
  return map[val] || 'Pending';
};

export const mapPaymentMethod = (raw) => {
  const val = String(raw || '').trim();
  if (['COD', 'UPI_QR', 'Stripe', 'PAY_AT_RESORT', 'NONE'].includes(val)) return val;
  return 'COD';
};
