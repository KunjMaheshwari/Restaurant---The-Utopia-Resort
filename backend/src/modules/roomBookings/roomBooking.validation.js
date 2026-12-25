import validator from 'validator';
import {
  computeNights,
  isPastIsoDate,
  isValidIsoDate,
  PHONE_REGEX,
} from '../../../utils/validators.js';
import { validateUtr } from '../../../services/orderService.js';

export const ROOM_CATEGORIES = [
  'Suite Room',
  'Premier Room',
  'Cottage Family Room',
  'Deluxe Room',
  'Interconnected Room',
];

export const ROOM_BOOKING_STATUSES = [
  'Pending',
  'Confirmed',
  'Rejected',
  'Cancelled',
  'Checked In',
  'Checked Out',
  'Completed',
];

export const ROOM_PAYMENT_STATUSES = [
  'Pending',
  'Submitted',
  'Verified',
  'Rejected',
  'Refunded',
];

export const ROOM_PAYMENT_METHODS = ['PAY_AT_RESORT', 'UPI_QR', 'NONE'];

export const toPrismaBookingStatus = (raw) => {
  if (raw === 'Checked In') return 'CheckedIn';
  if (raw === 'Checked Out') return 'CheckedOut';
  return raw;
};

export const fromPrismaBookingStatus = (raw) => {
  if (raw === 'CheckedIn') return 'Checked In';
  if (raw === 'CheckedOut') return 'Checked Out';
  return raw;
};

export const ALLOWED_BOOKING_TRANSITIONS = {
  Pending: ['Pending', 'Confirmed', 'Rejected', 'Cancelled'],
  Confirmed: ['Confirmed', 'Checked In', 'Cancelled', 'Rejected'],
  'Checked In': ['Checked In', 'Checked Out', 'Completed'],
  'Checked Out': ['Checked Out', 'Completed'],
  Rejected: ['Rejected'],
  Cancelled: ['Cancelled'],
  Completed: ['Completed'],
};

export const isBookingTransitionAllowed = (current, next) => {
  const curLabel = fromPrismaBookingStatus(current);
  const nextLabel = fromPrismaBookingStatus(next);
  if (!ROOM_BOOKING_STATUSES.includes(nextLabel)) return false;
  const allowed = ALLOWED_BOOKING_TRANSITIONS[curLabel] || [];
  return allowed.includes(nextLabel);
};

export const validateCreateBookingInput = (body = {}, fallbackUser = {}) => {
  const customerName = String(body.customerName || body.guestName || fallbackUser.name || '').trim();
  const email = String(body.email || fallbackUser.email || '').trim().toLowerCase();
  const phone = String(body.phone || fallbackUser.phone || '').trim();
  const roomCategory = String(body.roomCategory || '').trim();
  const checkIn = String(body.checkIn || '').trim();
  const checkOut = String(body.checkOut || '').trim();
  const numberOfRooms = Number(body.numberOfRooms ?? 1);
  const adults = Number(body.adults ?? 2);
  const children = Number(body.children ?? 0);
  const specialRequests = String(body.specialRequests || '').trim().slice(0, 800);
  const paymentMethod = ROOM_PAYMENT_METHODS.includes(body.paymentMethod)
    ? body.paymentMethod
    : 'PAY_AT_RESORT';
  const idempotencyKey = body.idempotencyKey
    ? String(body.idempotencyKey).trim().slice(0, 120)
    : undefined;

  if (customerName.length < 2 || customerName.length > 100) {
    return { valid: false, message: 'Customer full name must be between 2 and 100 characters.' };
  }
  if (!validator.isEmail(email)) {
    return { valid: false, message: 'A valid email address is required.' };
  }
  if (!PHONE_REGEX.test(phone)) {
    return { valid: false, message: 'A valid phone number (10–18 digits) is required.' };
  }
  if (!ROOM_CATEGORIES.includes(roomCategory)) {
    return { valid: false, message: 'Please select a valid room category.' };
  }
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || isPastIsoDate(checkIn)) {
    return { valid: false, message: 'Valid check-in (today or future) and check-out dates are required.' };
  }
  const nights = computeNights(checkIn, checkOut);
  if (nights < 1 || nights > 90) {
    return { valid: false, message: 'Check-out must be 1 to 90 nights after check-in.' };
  }
  if (!Number.isInteger(numberOfRooms) || numberOfRooms < 1 || numberOfRooms > 20) {
    return { valid: false, message: 'Number of rooms must be an integer between 1 and 20.' };
  }
  if (!Number.isInteger(adults) || adults < 1 || adults > 40) {
    return { valid: false, message: 'Number of adults must be an integer between 1 and 40.' };
  }
  if (!Number.isInteger(children) || children < 0 || children > 40) {
    return { valid: false, message: 'Number of children must be an integer between 0 and 40.' };
  }

  let upiTransactionReference = null;
  if (paymentMethod === 'UPI_QR' && body.upiTransactionReference) {
    const utrCheck = validateUtr(body.upiTransactionReference);
    if (!utrCheck.valid) return { valid: false, message: utrCheck.message };
    upiTransactionReference = utrCheck.value;
  }

  const guests = Array.isArray(body.guests)
    ? body.guests
        .filter((g) => g && String(g.fullName || '').trim().length > 0)
        .slice(0, 40)
        .map((g) => ({
          fullName: String(g.fullName).trim().slice(0, 100),
          guestType: g.guestType === 'child' ? 'child' : 'adult',
          age: Number.isFinite(Number(g.age)) ? Math.max(0, Math.min(120, Math.round(Number(g.age)))) : null,
          notes: String(g.notes || '').trim().slice(0, 200),
        }))
    : [];

  return {
    valid: true,
    data: {
      customerName,
      email,
      phone,
      roomCategory,
      checkIn,
      checkOut,
      nights,
      numberOfRooms,
      adults,
      children,
      specialRequests,
      paymentMethod,
      upiTransactionReference,
      idempotencyKey,
      guests,
    },
  };
};

export const validatePaymentUpdateInput = (body = {}) => {
  const paymentStatus = String(body.paymentStatus || '').trim();
  if (!ROOM_PAYMENT_STATUSES.includes(paymentStatus)) {
    return {
      valid: false,
      message: `Invalid payment status. Allowed: ${ROOM_PAYMENT_STATUSES.join(', ')}.`,
    };
  }
  const note = String(body.note || body.reason || '').trim().slice(0, 300);
  if (paymentStatus === 'Rejected' && note.length < 3) {
    return { valid: false, message: 'Please provide a rejection reason (at least 3 characters).' };
  }
  return { valid: true, paymentStatus, note };
};

export const enumerateStayDates = (checkIn, checkOut) => {
  const dates = [];
  const cursor = new Date(`${checkIn}T00:00:00.000Z`);
  const end = new Date(`${checkOut}T00:00:00.000Z`);
  while (cursor < end && dates.length < 90) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
};
