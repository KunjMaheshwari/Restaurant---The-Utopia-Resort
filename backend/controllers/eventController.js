import validator from 'validator';
import eventInquiryModel from '../models/eventInquiryModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  escapeRegex,
  isPastIsoDate,
  isValidIsoDate,
  PHONE_REGEX,
} from '../utils/validators.js';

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

    const inquiry = await eventInquiryModel.create({
      userId: req.user?.id || null,
      name,
      email,
      phone,
      eventType: eventType.slice(0, 100),
      eventDate,
      guestCount: Math.round(guestCount),
      venuePreference: venuePreference.slice(0, 120),
      budgetRange: budgetRange.slice(0, 80),
      requirements: requirements.slice(0, 1000),
      status: 'new',
    });

    await dispatchNotification({
      type: 'event_inquiry',
      recipient: email,
      subject: `THE UTOPIA RESORT — ${eventType} Received`,
      payload: {
        inquiryId: inquiry._id,
        eventType: inquiry.eventType,
        eventDate: inquiry.eventDate,
        guestCount: inquiry.guestCount,
        venuePreference: inquiry.venuePreference,
        budgetRange: inquiry.budgetRange,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Inquiry received. Our events desk will contact you shortly.',
      data: inquiry,
    });
  } catch (error) {
    return next(error);
  }
};

// Authenticated customer's own event inquiries (never matches records owned by another userId)
const listMyEventInquiries = async (req, res, next) => {
  try {
    const match = req.user.email
      ? { $or: [{ userId: req.user.id }, { userId: null, email: req.user.email }] }
      : { userId: req.user.id };
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const [items, total] = await Promise.all([
      eventInquiryModel.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit),
      eventInquiryModel.countDocuments(match),
    ]);
    return res.json({
      success: true,
      data: items,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: list event inquiries with pagination & filters
const listEventInquiries = async (req, res, next) => {
  try {
    const { status, eventType, search } = req.query;
    const filter = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (eventType && eventType !== 'All') {
      filter.eventType = { $regex: escapeRegex(String(eventType).trim()), $options: 'i' };
    }
    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { eventType: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [items, total] = await Promise.all([
      eventInquiryModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      eventInquiryModel.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: items,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: update event inquiry status + notify guest
const updateEventInquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const updates = { status };
    if (adminNotes !== undefined) {
      updates.adminNotes = String(adminNotes).trim().slice(0, 600);
    }

    const updated = await eventInquiryModel.findByIdAndUpdate(id, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    if (['contacted', 'confirmed'].includes(status)) {
      await dispatchNotification({
        type: 'event_inquiry_status',
        recipient: updated.email,
        subject: `Event Inquiry Update (${status.toUpperCase()}) — THE UTOPIA RESORT`,
        payload: {
          inquiryId: updated._id,
          eventType: updated.eventType,
          status,
          adminNotes: updated.adminNotes,
        },
      });
    }

    return res.json({ success: true, message: 'Status updated.', data: updated });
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
