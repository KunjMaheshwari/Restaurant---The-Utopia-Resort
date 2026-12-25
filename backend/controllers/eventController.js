import validator from 'validator';
import { getPrisma } from '../config/prisma.js';
import { isValidUuid } from '../utils/id.js';
import { mapEventInquiry } from '../utils/prismaMappers.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { isPastIsoDate, isValidIsoDate, PHONE_REGEX } from '../utils/validators.js';

const VALID_STATUSES = ['new', 'contacted', 'confirmed', 'archived'];

const createEventInquiry = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const eventType = String(req.body.eventType || 'Wedding / Event Inquiry').trim();
    const eventDate = String(req.body.eventDate || '').trim();
    const guestCount = Number(req.body.guestCount ?? 1);
    const venuePreference = String(req.body.venuePreference || '').trim();
    const budgetRange = String(req.body.budgetRange || '').trim();
    const requirements = String(req.body.requirements || '').trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name.' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!PHONE_REGEX.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }
    if (!isValidIsoDate(eventDate) || isPastIsoDate(eventDate)) {
      return res.status(400).json({
        success: false,
        message: 'Please select today or a future event date (YYYY-MM-DD).',
      });
    }
    if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > 5000) {
      return res.status(400).json({ success: false, message: 'Guest count must be between 1 and 5000.' });
    }

    const prisma = getPrisma();
    const inquiry = await prisma.eventInquiry.create({
      data: {
        userProfileId: req.user?.profileId || null,
        authUserId: req.user?.authUserId || null,
        name: name.slice(0, 100),
        email: email.slice(0, 160),
        phone: phone.slice(0, 24),
        eventType: eventType.slice(0, 100),
        eventDate: new Date(`${eventDate}T00:00:00.000Z`),
        guestCount: Math.round(guestCount),
        venuePreference: venuePreference.slice(0, 120),
        budgetRange: budgetRange.slice(0, 80),
        requirements: requirements.slice(0, 1000),
        status: 'new',
      },
    });

    await dispatchNotification({
      type: 'event_inquiry',
      recipient: email,
      subject: `THE UTOPIA RESORT — ${eventType} Received`,
      payload: {
        inquiryId: inquiry.id,
        eventType: inquiry.eventType,
        eventDate,
        guestCount: inquiry.guestCount,
        venuePreference: inquiry.venuePreference,
        budgetRange: inquiry.budgetRange,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Inquiry received. Our events desk will contact you shortly.',
      data: mapEventInquiry(inquiry),
    });
  } catch (error) {
    return next(error);
  }
};

const listMyEventInquiries = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const where = req.user.email
      ? { OR: [{ authUserId }, { authUserId: null, email: req.user.email }] }
      : { authUserId };
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const [items, total] = await Promise.all([
      prisma.eventInquiry.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.eventInquiry.count({ where }),
    ]);
    return res.json({
      success: true,
      data: items.map(mapEventInquiry),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const listEventInquiries = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const { status, eventType, search } = req.query;
    const where = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      where.status = status;
    }
    if (eventType && eventType !== 'All') {
      where.eventType = { contains: String(eventType).trim(), mode: 'insensitive' };
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { eventType: { contains: q, mode: 'insensitive' } },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [items, total] = await Promise.all([
      prisma.eventInquiry.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.eventInquiry.count({ where }),
    ]);

    return res.json({
      success: true,
      data: items.map(mapEventInquiry),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const updateEventInquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const prisma = getPrisma();
    const existing = await prisma.eventInquiry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    const updated = await prisma.eventInquiry.update({
      where: { id },
      data: {
        status,
        ...(adminNotes !== undefined ? { adminNotes: String(adminNotes).trim().slice(0, 600) } : {}),
      },
    });

    if (['contacted', 'confirmed'].includes(status)) {
      await dispatchNotification({
        type: 'event_inquiry_status',
        recipient: updated.email,
        subject: `Event Inquiry Update (${status.toUpperCase()}) — THE UTOPIA RESORT`,
        payload: {
          inquiryId: updated.id,
          eventType: updated.eventType,
          status,
          adminNotes: updated.adminNotes,
        },
      });
    }

    return res.json({ success: true, message: 'Status updated.', data: mapEventInquiry(updated) });
  } catch (error) {
    return next(error);
  }
};

export {
  createEventInquiry,
  listMyEventInquiries,
  listEventInquiries,
  updateEventInquiryStatus,
};
