import validator from 'validator';
import reservationModel from '../models/reservationModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  escapeRegex,
  isPastIsoDate,
  isValidIsoDate,
  PHONE_REGEX,
  TIME_SLOT_REGEX,
} from '../utils/validators.js';

const VALID_STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled', 'completed'];

const createReservation = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const date = String(req.body.date || '').trim();
    const time = String(req.body.time || '').trim();
    const guests = Number(req.body.guests);
    const specialRequests = String(req.body.specialRequests || '').trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name.' });
    }
    if (!PHONE_REGEX.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!isValidIsoDate(date) || isPastIsoDate(date)) {
      return res.status(400).json({
        success: false,
        message: 'Please select today or a future reservation date (YYYY-MM-DD).',
      });
    }
    if (!time || !TIME_SLOT_REGEX.test(time)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid reservation time (e.g., 19:30 or 08:00 PM).',
      });
    }
    if (!Number.isInteger(guests) || guests < 1 || guests > 30) {
      return res.status(400).json({ success: false, message: 'Guests must be between 1 and 30.' });
    }

    // Duplicate booking prevention for active reservations on the same slot
    const duplicate = await reservationModel.findOne({
      email,
      date,
      time,
      status: { $in: ['pending', 'confirmed'] },
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active reservation request for this date and time.',
      });
    }

    const reservation = new reservationModel({
      userId: req.user?.id || null,
      name,
      phone,
      email,
      date,
      time,
      guests,
      specialRequests: specialRequests.slice(0, 500),
      status: 'pending',
    });

    await reservation.save();
    await dispatchNotification({
      type: 'table_reservation',
      recipient: email,
      subject: 'Table Reservation Inquiry Received — THE UTOPIA RESORT',
      payload: { reservationId: reservation._id, date, time, guests },
    });

    return res.status(201).json({
      success: true,
      message: 'Reservation inquiry received. Our team will confirm availability shortly.',
      data: reservation,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active reservation request for this date and time.',
      });
    }
    return next(error);
  }
};

// Authenticated customer's own reservations (never matches records owned by another userId)
const listMyReservations = async (req, res, next) => {
  try {
    const match = req.user.email
      ? { $or: [{ userId: req.user.id }, { userId: null, email: req.user.email }] }
      : { userId: req.user.id };
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const [reservations, total] = await Promise.all([
      reservationModel.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit),
      reservationModel.countDocuments(match),
    ]);
    return res.json({
      success: true,
      data: reservations,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Authenticated customer cancels their own pending/confirmed reservation
const cancelMyReservation = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }
    const reservation = await reservationModel.findById(id);
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    const ownsRecord =
      reservation.userId === req.user.id ||
      (!reservation.userId && req.user.email && reservation.email === req.user.email);
    if (!ownsRecord && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this reservation.' });
    }
    if (['cancelled', 'rejected', 'completed'].includes(reservation.status)) {
      return res.status(400).json({
        success: false,
        message: `Reservation is already ${reservation.status}.`,
      });
    }

    reservation.status = 'cancelled';
    await reservation.save();

    await dispatchNotification({
      type: 'table_reservation_cancelled',
      recipient: reservation.email,
      subject: 'Table Reservation Cancelled — THE UTOPIA RESORT',
      payload: { reservationId: reservation._id, date: reservation.date, time: reservation.time },
    });

    return res.json({ success: true, message: 'Reservation cancelled.', data: reservation });
  } catch (error) {
    return next(error);
  }
};

// Admin: list reservations with pagination & filters
const listReservations = async (req, res, next) => {
  try {
    const { status, date, search } = req.query;
    const filter = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (date && isValidIsoDate(String(date).trim())) {
      filter.date = String(date).trim();
    }
    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [reservations, total] = await Promise.all([
      reservationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      reservationModel.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: reservations,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: approve/reject/update reservation status + notify guest
const updateReservationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const updates = { status };
    if (adminNotes !== undefined) {
      updates.adminNotes = String(adminNotes).trim().slice(0, 500);
    }

    const updated = await reservationModel.findByIdAndUpdate(id, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    if (['confirmed', 'rejected', 'cancelled'].includes(status)) {
      await dispatchNotification({
        type: 'table_reservation_status',
        recipient: updated.email,
        subject: `Table Reservation ${status.toUpperCase()} — THE UTOPIA RESORT`,
        payload: {
          reservationId: updated._id,
          date: updated.date,
          time: updated.time,
          status,
          adminNotes: updated.adminNotes,
        },
      });
    }

    return res.json({ success: true, message: 'Reservation status updated.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export {
  createReservation,
  listMyReservations,
  cancelMyReservation,
  listReservations,
  updateReservationStatus,
};
