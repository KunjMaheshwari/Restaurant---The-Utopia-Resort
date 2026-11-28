export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const PHONE_REGEX = /^\+?[0-9\s\-()]{10,18}$/;
export const TIME_SLOT_REGEX = /^([01]?\d|2[0-3]):[0-5]\d(\s?(AM|PM|am|pm))?$/;

export const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getTodayIsoDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const isValidIsoDate = (dateStr) => {
  if (!ISO_DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export const isPastIsoDate = (dateStr) => {
  if (!isValidIsoDate(dateStr)) return true;
  return dateStr < getTodayIsoDate();
};

export const computeNights = (checkIn, checkOut) => {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) return 0;
  const start = new Date(`${checkIn}T00:00:00.000Z`);
  const end = new Date(`${checkOut}T00:00:00.000Z`);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
};

export const isSafeImageUrl = (value) => {
  const str = String(value || '').trim();
  if (!str) return false;
  if (/^(javascript|data|vbscript):/i.test(str)) return false;
  if (str.startsWith('http://') || str.startsWith('https://') || str.startsWith('/')) return true;
  return /^[a-zA-Z0-9._-]+$/.test(str);
};

export const parseDateRangeFilter = (startDate, endDate) => {
  if (!startDate && !endDate) return null;
  const range = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) {
      range.$gte = start;
    }
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
};
