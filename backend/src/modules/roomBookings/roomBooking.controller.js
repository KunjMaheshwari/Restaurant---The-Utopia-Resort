import { getPrisma } from '../../../config/prisma.js';
import { isValidUuid } from '../../../utils/id.js';
import { isValidIsoDate } from '../../../utils/validators.js';
import {
  addAdminBookingNote,
  cancelCustomerBooking,
  checkRoomAvailability,
  createRoomBooking,
  exportBookingsCsv,
  getBookingDetails,
  getRoomBookingStats,
  listAdminBookings,
  listCustomerBookings,
  listRoomsCatalog,
  updateAdminBookingPayment,
  updateAdminBookingStatus,
} from './roomBooking.service.js';
import {
  ROOM_CATEGORIES,
  validateCreateBookingInput,
  validatePaymentUpdateInput,
} from './roomBooking.validation.js';

export const getRooms = async (_req, res, next) => {
  try {
    const rooms = await listRoomsCatalog();
    return res.json({ success: true, data: rooms });
  } catch (error) {
    return next(error);
  }
};

export const checkAvailability = async (req, res, next) => {
  try {
    const { roomCategory, checkIn, checkOut, numberOfRooms } = req.query;
    const result = await checkRoomAvailability({
      roomCategory: String(roomCategory || '').trim(),
      checkIn: String(checkIn || '').trim(),
      checkOut: String(checkOut || '').trim(),
      numberOfRooms: Math.max(1, Number(numberOfRooms || 1)),
    });
    return res.json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const submitBooking = async (req, res, next) => {
  try {
    const parsed = validateCreateBookingInput(req.body, req.user);
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.message });
    }
    const { booking, duplicate } = await createRoomBooking({ data: parsed.data, user: req.user });
    return res.status(duplicate ? 200 : 201).json({
      success: true,
      message: duplicate
        ? 'Booking request already submitted.'
        : 'Room booking request received (Pending Confirmation).',
      data: booking,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyBookings = async (req, res, next) => {
  try {
    const userId = req.user.authUserId || req.user.id;
    const result = await listCustomerBookings({ userId, query: req.query });
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const getBookingById = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }
    const detail = await getBookingDetails({ id: req.params.id, user: req.user });
    return res.json({ success: true, data: detail });
  } catch (error) {
    return next(error);
  }
};

export const cancelBooking = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }
    const updated = await cancelCustomerBooking({
      id: req.params.id,
      user: req.user,
      reason: req.body?.reason || 'Cancelled by guest',
    });
    return res.json({ success: true, message: 'Room booking cancelled.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export const adminListBookings = async (req, res, next) => {
  try {
    const result = await listAdminBookings(req.query);
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const adminGetStats = async (_req, res, next) => {
  try {
    const stats = await getRoomBookingStats();
    return res.json({ success: true, data: stats });
  } catch (error) {
    return next(error);
  }
};

export const adminExportCsv = async (req, res, next) => {
  try {
    const csv = await exportBookingsCsv(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="utopia-room-bookings.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
};

export const adminUpdateStatus = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }
    const status = String(req.body?.bookingStatus || req.body?.status || '').trim();
    const updated = await updateAdminBookingStatus({
      id: req.params.id,
      nextStatus: status,
      adminNotes: req.body?.adminNotes,
      user: req.user,
    });
    return res.json({ success: true, message: `Booking status updated to ${status}.`, data: updated });
  } catch (error) {
    return next(error);
  }
};

export const adminUpdatePayment = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }
    const parsed = validatePaymentUpdateInput(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.message });
    }
    const updated = await updateAdminBookingPayment({
      id: req.params.id,
      paymentStatus: parsed.paymentStatus,
      note: parsed.note,
      user: req.user,
    });
    return res.json({
      success: true,
      message: `Payment status updated to ${parsed.paymentStatus}.`,
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const adminAddNote = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
    }
    const updated = await addAdminBookingNote({
      id: req.params.id,
      note: req.body?.note || req.body?.adminNotes,
      user: req.user,
    });
    return res.json({ success: true, message: 'Internal note saved.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export const adminSetAvailability = async (req, res, next) => {
  try {
    const roomCategory = String(req.body?.roomCategory || '').trim();
    const date = String(req.body?.date || '').trim();
    const totalRooms = Number(req.body?.totalRooms);
    const blockedRooms = Number(req.body?.blockedRooms ?? 0);
    const isBlocked = Boolean(req.body?.isBlocked);

    if (!ROOM_CATEGORIES.includes(roomCategory) || !isValidIsoDate(date)) {
      return res.status(400).json({ success: false, message: 'Valid roomCategory and date (YYYY-MM-DD) required.' });
    }
    if (!Number.isInteger(totalRooms) || totalRooms < 0 || !Number.isInteger(blockedRooms) || blockedRooms < 0) {
      return res.status(400).json({ success: false, message: 'totalRooms and blockedRooms must be non-negative integers.' });
    }

    const prisma = getPrisma();
    const room = await prisma.roomCategory.findUnique({ where: { name: roomCategory } });
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room category not found.' });
    }

    const row = await prisma.roomAvailability.upsert({
      where: {
        roomCategoryId_date: {
          roomCategoryId: room.id,
          date: new Date(`${date}T00:00:00.000Z`),
        },
      },
      create: {
        roomCategoryId: room.id,
        date: new Date(`${date}T00:00:00.000Z`),
        totalRooms,
        blockedRooms,
        isBlocked,
        note: String(req.body?.note || '').trim().slice(0, 300),
      },
      update: {
        totalRooms,
        blockedRooms,
        isBlocked,
        note: String(req.body?.note || '').trim().slice(0, 300),
      },
    });
    return res.json({ success: true, message: 'Availability updated.', data: row });
  } catch (error) {
    return next(error);
  }
};
