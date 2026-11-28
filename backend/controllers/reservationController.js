import validator from 'validator';
import reservationModel from '../models/reservationModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';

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
    if (!/^\+?[0-9\s\-()]{10,18}$/.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !time) {
      return res.status(400).json({ success: false, message: 'Please select a valid date and time.' });
    }
    if (!Number.isInteger(guests) || guests < 1 || guests > 30) {
      return res.status(400).json({ success: false, message: 'Guests must be between 1 and 30.' });
    }

    const reservation = new reservationModel({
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
      subject: `Table Reservation Inquiry Received — THE UTOPIA RESORT`,
      payload: { reservationId: reservation._id, date, time, guests },
    });
    return res.status(201).json({
      success: true,
      message: 'Reservation inquiry received. Our team will confirm availability shortly.',
      data: reservation,
    });
  } catch (error) {
    return next(error);
  }
};

const listReservations = async (_req, res, next) => {
  try {
    const reservations = await reservationModel.find({}).sort({ createdAt: -1 }).limit(100);
    return res.json({ success: true, data: reservations });
  } catch (error) {
    return next(error);
  }
};

const updateReservationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const updated = await reservationModel.findByIdAndUpdate(id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }
    return res.json({ success: true, message: 'Reservation status updated.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export { createReservation, listReservations, updateReservationStatus };
