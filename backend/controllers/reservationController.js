import validator from 'validator';
import { getPrisma } from '../config/prisma.js';
import { isValidUuid } from '../utils/id.js';
import { mapReservation } from '../utils/prismaMappers.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { isPastIsoDate, isValidIsoDate, PHONE_REGEX, TIME_SLOT_REGEX } from '../utils/validators.js';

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

    const prisma = getPrisma();
    const reservationDate = new Date(`${date}T00:00:00.000Z`);
    const duplicate = await prisma.tableReservation.findFirst({
      where: {
        email,
        reservationDate,
        timeSlot: time,
        status: { in: ['pending', 'confirmed'] },
      },
      select: { id: true },
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active reservation request for this date and time.',
      });
    }

    const reservation = await prisma.tableReservation.create({
      data: {
        userProfileId: req.user?.profileId || null,
        authUserId: req.user?.authUserId || null,
        name: name.slice(0, 100),
        phone: phone.slice(0, 24),
        email: email.slice(0, 160),
        reservationDate,
        timeSlot: time.slice(0, 24),
        guests,
        specialRequests: specialRequests.slice(0, 500),
        status: 'pending',
      },
    });

    await dispatchNotification({
      type: 'table_reservation',
      recipient: email,
      subject: 'Table Reservation Inquiry Received — THE UTOPIA RESORT',
      payload: { reservationId: reservation.id, date, time, guests },
    });

    return res.status(201).json({
      success: true,
      message: 'Reservation inquiry received. Our team will confirm availability shortly.',
      data: mapReservation(reservation),
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: 'You already have an active reservation request for this date and time.',
      });
    }
    return next(error);
  }
};

const listMyReservations = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const where = req.user.email
      ? { OR: [{ authUserId }, { authUserId: null, email: req.user.email }] }
      : { authUserId };
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const [items, total] = await Promise.all([
      prisma.tableReservation.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.tableReservation.count({ where }),
    ]);
    return res.json({
      success: true,
      data: items.map(mapReservation),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const cancelMyReservation = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }
    const prisma = getPrisma();
    const reservation = await prisma.tableReservation.findUnique({ where: { id } });
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    const authUserId = req.user.authUserId || req.user.id;
    const ownsRecord =
      reservation.authUserId === authUserId ||
      (!reservation.authUserId && req.user.email && reservation.email === req.user.email);
    if (!ownsRecord && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this reservation.' });
    }
    if (['cancelled', 'rejected', 'completed'].includes(reservation.status)) {
      return res.status(400).json({
        success: false,
        message: `Reservation is already ${reservation.status}.`,
      });
    }

    const updated = await prisma.tableReservation.update({
      where: { id },
      data: { status: 'cancelled' },
    });

    await dispatchNotification({
      type: 'table_reservation_cancelled',
      recipient: updated.email,
      subject: 'Table Reservation Cancelled — THE UTOPIA RESORT',
      payload: {
        reservationId: updated.id,
        date: updated.reservationDate.toISOString().slice(0, 10),
        time: updated.timeSlot,
      },
    });

    return res.json({ success: true, message: 'Reservation cancelled.', data: mapReservation(updated) });
  } catch (error) {
    return next(error);
  }
};

const listReservations = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const { status, date, search } = req.query;
    const where = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      where.status = status;
    }
    if (date && isValidIsoDate(String(date).trim())) {
      where.reservationDate = new Date(`${String(date).trim()}T00:00:00.000Z`);
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [items, total] = await Promise.all([
      prisma.tableReservation.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.tableReservation.count({ where }),
    ]);

    return res.json({
      success: true,
      data: items.map(mapReservation),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const updateReservationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const prisma = getPrisma();
    const existing = await prisma.tableReservation.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    const updated = await prisma.tableReservation.update({
      where: { id },
      data: {
        status,
        ...(adminNotes !== undefined ? { adminNotes: String(adminNotes).trim().slice(0, 500) } : {}),
      },
    });

    if (['confirmed', 'rejected', 'cancelled'].includes(status)) {
      await dispatchNotification({
        type: 'table_reservation_status',
        recipient: updated.email,
        subject: `Table Reservation ${status.toUpperCase()} — THE UTOPIA RESORT`,
        payload: {
          reservationId: updated.id,
          date: updated.reservationDate.toISOString().slice(0, 10),
          time: updated.timeSlot,
          status,
          adminNotes: updated.adminNotes,
        },
      });
    }

    return res.json({ success: true, message: 'Reservation status updated.', data: mapReservation(updated) });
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
