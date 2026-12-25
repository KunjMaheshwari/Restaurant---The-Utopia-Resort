import { getPrototypeConfig, isPrototypeMode } from '../config/prototypeConfig.js';
import { isValidUuid } from '../utils/id.js';
import {
  createRoomBooking,
  listAdminBookings,
  listCustomerBookings,
  listRoomsCatalog,
  updateAdminBookingStatus,
} from '../src/modules/roomBookings/roomBooking.service.js';
import { validateCreateBookingInput } from '../src/modules/roomBookings/roomBooking.validation.js';

const listRooms = async (_req, res, next) => {
  try {
    const { booking } = getPrototypeConfig();
    const rooms = await listRoomsCatalog();
    return res.json({
      success: true,
      prototypeMode: isPrototypeMode(),
      bookingBoundary: booking,
      data: rooms,
    });
  } catch (error) {
    return next(error);
  }
};

const getRoomById = async (req, res, next) => {
  try {
    const { booking } = getPrototypeConfig();
    const rooms = await listRoomsCatalog();
    const room = rooms.find((r) => r.slug === req.params.id || r.id === req.params.id);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room category not found.' });
    }
    return res.json({
      success: true,
      prototypeMode: isPrototypeMode(),
      bookingBoundary: booking,
      data: room,
    });
  } catch (error) {
    return next(error);
  }
};

// Maps legacy stay inquiries cleanly onto RoomBooking requests (Pending Confirmation)
const createStayInquiry = async (req, res, next) => {
  try {
    const parsed = validateCreateBookingInput(req.body, req.user || {});
    if (!parsed.valid) {
      return res.status(400).json({ success: false, message: parsed.message });
    }
    const pseudoUser = req.user || { id: null, authUserId: null, profileId: null, role: 'customer' };
    const { booking } = await createRoomBooking({ data: parsed.data, user: pseudoUser });
    return res.status(201).json({
      success: true,
      message: isPrototypeMode()
        ? 'Demo stay inquiry submitted successfully (prototype demonstration — Pending Confirmation).'
        : 'Stay inquiry recorded (pending confirmation by front desk).',
      bookingBoundary: getPrototypeConfig().booking,
      data: booking,
    });
  } catch (error) {
    return next(error);
  }
};

const listMyStayInquiries = async (req, res, next) => {
  try {
    const userId = req.user.authUserId || req.user.id;
    const result = await listCustomerBookings({ userId, query: req.query });
    return res.json({
      success: true,
      bookingBoundary: getPrototypeConfig().booking,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

const listStayInquiries = async (req, res, next) => {
  try {
    const result = await listAdminBookings(req.query);
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

const updateStayInquiryStatus = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry ID.' });
    }
    const statusMap = {
      pending: 'Pending',
      contacted: 'Pending',
      confirmed: 'Confirmed',
      cancelled: 'Cancelled',
    };
    const rawStatus = String(req.body.status || '').trim();
    const nextStatus = statusMap[rawStatus.toLowerCase()] || rawStatus;
    const updated = await updateAdminBookingStatus({
      id: req.params.id,
      nextStatus,
      adminNotes: req.body.adminNotes,
      user: req.user,
    });
    return res.json({ success: true, message: 'Stay inquiry updated.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export {
  listRooms,
  getRoomById,
  createStayInquiry,
  listMyStayInquiries,
  listStayInquiries,
  updateStayInquiryStatus,
};
