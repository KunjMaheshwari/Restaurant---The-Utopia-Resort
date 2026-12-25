import validator from 'validator';
import { getPrisma } from '../config/prisma.js';
import { isValidUuid } from '../utils/id.js';
import { mapContact } from '../utils/prismaMappers.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { PHONE_REGEX } from '../utils/validators.js';

const VALID_STATUSES = ['new', 'in_progress', 'resolved', 'spam'];
const DUPLICATE_COOLDOWN_MS = 10 * 60 * 1000;

const createContactMessage = async (req, res, next) => {
  try {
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

    const prisma = getPrisma();
    const recentDuplicate = await prisma.contactInquiry.findFirst({
      where: {
        email,
        message,
        createdAt: { gte: new Date(Date.now() - DUPLICATE_COOLDOWN_MS) },
      },
      select: { id: true },
    });
    if (recentDuplicate) {
      return res.status(429).json({
        success: false,
        message: 'This message was already submitted recently. Our team will respond shortly.',
      });
    }

    const record = await prisma.contactInquiry.create({
      data: {
        userProfileId: req.user?.profileId || null,
        authUserId: req.user?.authUserId || null,
        name: name.slice(0, 100),
        email: email.slice(0, 160),
        phone: phone.slice(0, 24),
        subject: subject.slice(0, 140),
        message: message.slice(0, 2000),
        status: 'new',
      },
    });

    await dispatchNotification({
      type: 'contact_message',
      recipient: email,
      subject: `We Received Your Message: ${subject} — THE UTOPIA RESORT`,
      payload: { contactId: record.id, subject },
    });

    return res.status(201).json({
      success: true,
      message: 'Your message has been received. Our concierge desk will respond shortly.',
      data: mapContact(record),
    });
  } catch (error) {
    return next(error);
  }
};

const listContactMessages = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const { status, search } = req.query;
    const where = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      where.status = status;
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
        { message: { contains: q, mode: 'insensitive' } },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [items, total] = await Promise.all([
      prisma.contactInquiry.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.contactInquiry.count({ where }),
    ]);

    return res.json({
      success: true,
      data: items.map(mapContact),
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
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact message ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const prisma = getPrisma();
    const existing = await prisma.contactInquiry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Contact message not found.' });
    }

    const updated = await prisma.contactInquiry.update({
      where: { id },
      data: {
        status,
        ...(adminNotes !== undefined ? { adminNotes: String(adminNotes).trim().slice(0, 600) } : {}),
      },
    });

    return res.json({ success: true, message: 'Contact message updated.', data: mapContact(updated) });
  } catch (error) {
    return next(error);
  }
};

export { createContactMessage, listContactMessages, updateContactStatus };
