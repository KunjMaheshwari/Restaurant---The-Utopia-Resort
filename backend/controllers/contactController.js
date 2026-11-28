import validator from 'validator';
import contactModel from '../models/contactModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex, PHONE_REGEX } from '../utils/validators.js';

const VALID_STATUSES = ['new', 'in_progress', 'resolved', 'spam'];
const DUPLICATE_COOLDOWN_MS = 10 * 60 * 1000;

const createContactMessage = async (req, res, next) => {
  try {
    // Honeypot anti-spam check: bots fill hidden 'website' field
    if (req.body.website && String(req.body.website).trim().length > 0) {
      return res.status(200).json({
        success: true,
        message: 'Thank you for contacting THE UTOPIA RESORT.',
      });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const subject = String(req.body.subject || 'General Inquiry').trim();
    const message = String(req.body.message || '').trim();

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name (2-80 characters).' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (phone && !PHONE_REGEX.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
    }
    if (subject.length < 2 || subject.length > 140) {
      return res.status(400).json({ success: false, message: 'Subject must be between 2 and 140 characters.' });
    }
    if (message.length < 5 || message.length > 2000) {
      return res.status(400).json({ success: false, message: 'Message must be between 5 and 2000 characters.' });
    }

    // Duplicate message spam cooldown
    const recentDuplicate = await contactModel.findOne({
      email,
      message,
      createdAt: { $gte: new Date(Date.now() - DUPLICATE_COOLDOWN_MS) },
    });
    if (recentDuplicate) {
      return res.status(429).json({
        success: false,
        message: 'This message was already submitted recently. Our team will respond shortly.',
      });
    }

    const record = await contactModel.create({
      userId: req.user?.id || null,
      name,
      email,
      phone,
      subject,
      message,
      status: 'new',
    });

    await dispatchNotification({
      type: 'contact_message',
      recipient: email,
      subject: `We Received Your Message: ${subject} — THE UTOPIA RESORT`,
      payload: { contactId: record._id, subject },
    });

    return res.status(201).json({
      success: true,
      message: 'Your message has been received. Our concierge desk will respond shortly.',
      data: record,
    });
  } catch (error) {
    return next(error);
  }
};

const listContactMessages = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }, { subject: regex }, { message: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [items, total] = await Promise.all([
      contactModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      contactModel.countDocuments(filter),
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

const updateContactStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact message ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const updates = { status };
    if (adminNotes !== undefined) {
      updates.adminNotes = String(adminNotes).trim().slice(0, 600);
    }

    const updated = await contactModel.findByIdAndUpdate(id, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Contact message not found.' });
    }

    return res.json({ success: true, message: 'Contact message updated.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export { createContactMessage, listContactMessages, updateContactStatus };
