import validator from 'validator';
import eventInquiryModel from '../models/eventInquiryModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';

const createEventInquiry = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const eventType = String(req.body.eventType || 'Wedding / Event Inquiry').trim();
    const eventDate = String(req.body.eventDate || '').trim();
    const guestCount = Number(req.body.guestCount || 1);
    const requirements = String(req.body.requirements || '').trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name.' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!/^\+?[0-9\s\-()]{10,18}$/.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      return res.status(400).json({ success: false, message: 'Please select a valid date.' });
    }
    if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > 5000) {
      return res.status(400).json({ success: false, message: 'Guest count must be between 1 and 5000.' });
    }

    const inquiry = await eventInquiryModel.create({
      name,
      email,
      phone,
      eventType: eventType.slice(0, 100),
      eventDate,
      guestCount: Math.round(guestCount),
      requirements: requirements.slice(0, 1000),
      status: 'new',
    });

    await dispatchNotification({
      type: 'event_inquiry',
      recipient: email,
      subject: `THE UTOPIA RESORT — ${eventType} Received`,
      payload: { inquiryId: inquiry._id },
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

const listEventInquiries = async (_req, res, next) => {
  try {
    const items = await eventInquiryModel.find({}).sort({ createdAt: -1 }).limit(100);
    return res.json({ success: true, data: items });
  } catch (error) {
    return next(error);
  }
};

const updateEventInquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry ID.' });
    }
    if (!['new', 'contacted', 'confirmed', 'archived'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }
    const updated = await eventInquiryModel.findByIdAndUpdate(id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }
    return res.json({ success: true, message: 'Status updated.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export { createEventInquiry, listEventInquiries, updateEventInquiryStatus };
