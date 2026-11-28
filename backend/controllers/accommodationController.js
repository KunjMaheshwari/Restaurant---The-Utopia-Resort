import validator from 'validator';
import stayInquiryModel from '../models/stayInquiryModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  computeNights,
  escapeRegex,
  isPastIsoDate,
  isValidIsoDate,
  PHONE_REGEX,
} from '../utils/validators.js';
import { getPrototypeConfig, isPrototypeMode } from '../config/prototypeConfig.js';

const VALID_STATUSES = ['pending', 'contacted', 'confirmed', 'cancelled'];

const buildRoomsCatalog = () => {
  const { booking, prototypeMode } = getPrototypeConfig();
  const availabilityMode = prototypeMode ? 'prototype_demo' : 'external_provider';
  return [
    {
      id: 'suite-room',
      name: 'Suite Room',
      image: '/assets/rooms/suite-room.jpg',
      description:
        'Spacious signature suite crafted for elevated royal comfort, tasteful interiors, and tranquil views.',
      sampleTariffInr: 7500,
      sizeSqFt: 450,
      bedType: 'King Bed + Living Lounge',
      maxAdults: 3,
      maxChildren: 2,
      amenities: [
        'Air Conditioning',
        'Separate Seating Area',
        'Complimentary Wi-Fi',
        'LED Television',
        'Tea/Coffee Maker',
        '24-Hour Room Service',
        'Pool & Garden Access',
      ],
      availabilityMode,
      bookingUrl: booking.bookingUrl,
    },
    {
      id: 'premier-room',
      name: 'Premier Room',
      image: '/assets/rooms/premier-room.jpg',
      description:
        'Over 300 square feet with two king-sized double beds and lush greenery views — ideal for family vacations.',
      sampleTariffInr: 5800,
      sizeSqFt: 320,
      bedType: 'Two King-Sized Double Beds',
      maxAdults: 4,
      maxChildren: 2,
      amenities: [
        'Air Conditioning',
        'Garden View',
        'Complimentary Wi-Fi',
        'LED Television',
        'Tea/Coffee Maker',
        'Room Service',
      ],
      availabilityMode,
      bookingUrl: booking.bookingUrl,
    },
    {
      id: 'cottage-family-room',
      name: 'Cottage Family Room',
      image: '/assets/rooms/cottage-family-room.jpg',
      description:
        'Surrounded by lush greenery and serene water bodies for relaxing family retreats.',
      sampleTariffInr: 6400,
      sizeSqFt: 380,
      bedType: 'Family Cottage Configuration',
      maxAdults: 4,
      maxChildren: 2,
      amenities: [
        'Private Sit-Out',
        'Water Body & Lawn Views',
        'Air Conditioning',
        'Complimentary Wi-Fi',
        'LED Television',
        'Room Service',
      ],
      availabilityMode,
      bookingUrl: booking.bookingUrl,
    },
    {
      id: 'deluxe-room',
      name: 'Deluxe Room',
      image: '/assets/rooms/deluxe-room.jpg',
      description:
        'Designed for modern travelers seeking leisurely comfort with a spacious Queen-size bed.',
      sampleTariffInr: 4500,
      sizeSqFt: 260,
      bedType: 'Queen-Size Bed',
      maxAdults: 2,
      maxChildren: 1,
      amenities: [
        'Air Conditioning',
        'Complimentary Wi-Fi',
        'LED Television',
        'Tea/Coffee Maker',
        'Room Service',
      ],
      availabilityMode,
      bookingUrl: booking.bookingUrl,
    },
    {
      id: 'interconnected-room',
      name: 'Interconnected Room',
      image: '/assets/rooms/interconnected-room.jpg',
      description:
        'Adjoining rooms with private balcony views overlooking manicured gardens.',
      sampleTariffInr: 8200,
      sizeSqFt: 520,
      bedType: 'Two Adjoining Rooms',
      maxAdults: 4,
      maxChildren: 3,
      amenities: [
        'Interconnecting Door',
        'Private Balcony',
        'Garden Views',
        'Air Conditioning',
        'Complimentary Wi-Fi',
        'LED Television',
      ],
      availabilityMode,
      bookingUrl: booking.bookingUrl,
    },
  ];
};

const listRooms = (_req, res) => {
  const { booking } = getPrototypeConfig();
  return res.json({
    success: true,
    prototypeMode: isPrototypeMode(),
    bookingBoundary: booking,
    data: buildRoomsCatalog(),
  });
};

const getRoomById = (req, res) => {
  const { booking } = getPrototypeConfig();
  const room = buildRoomsCatalog().find((r) => r.id === req.params.id);
  if (!room) {
    return res.status(404).json({ success: false, message: 'Room category not found.' });
  }
  return res.json({
    success: true,
    prototypeMode: isPrototypeMode(),
    bookingBoundary: booking,
    data: room,
  });
};

const createStayInquiry = async (req, res, next) => {
  try {
    const guestName = String(req.body.guestName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const roomCategory = String(req.body.roomCategory || '').trim();
    const checkIn = String(req.body.checkIn || '').trim();
    const checkOut = String(req.body.checkOut || '').trim();
    const adults = Number(req.body.adults ?? 2);
    const children = Number(req.body.children ?? 0);
    const specialRequests = String(req.body.specialRequests || '').trim();

    if (guestName.length < 2 || guestName.length > 80) {
      return res.status(400).json({ success: false, message: 'Valid guest name is required.' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }
    if (!PHONE_REGEX.test(phone)) {
      return res.status(400).json({ success: false, message: 'Valid phone number is required.' });
    }
    if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || isPastIsoDate(checkIn)) {
      return res.status(400).json({
        success: false,
        message: 'Valid check-in (today or future) and check-out dates are required.',
      });
    }
    const nights = computeNights(checkIn, checkOut);
    if (nights < 1 || nights > 90) {
      return res.status(400).json({
        success: false,
        message: 'Check-out date must be at least 1 night after check-in (maximum 90 nights).',
      });
    }
    if (!Number.isFinite(adults) || adults < 1 || adults > 20) {
      return res.status(400).json({ success: false, message: 'Adults must be between 1 and 20.' });
    }
    if (!Number.isFinite(children) || children < 0 || children > 20) {
      return res.status(400).json({ success: false, message: 'Children must be between 0 and 20.' });
    }

    const validNames = buildRoomsCatalog().map((r) => r.name);
    if (!validNames.includes(roomCategory)) {
      return res.status(400).json({ success: false, message: 'Please select a valid room category.' });
    }

    const inquiry = await stayInquiryModel.create({
      userId: req.user?.id || null,
      guestName,
      email,
      phone,
      roomCategory,
      checkIn,
      checkOut,
      nights,
      adults: Math.round(adults),
      children: Math.round(children),
      specialRequests: specialRequests.slice(0, 600),
      status: 'pending',
    });

    const { booking } = getPrototypeConfig();
    await dispatchNotification({
      type: 'stay_inquiry',
      recipient: email,
      subject: `THE UTOPIA RESORT — ${roomCategory} Demo Inquiry Received`,
      payload: {
        inquiryId: inquiry._id,
        roomCategory,
        checkIn,
        checkOut,
        nights,
        note: booking.note,
      },
    });

    return res.status(201).json({
      success: true,
      message: isPrototypeMode()
        ? 'Demo stay inquiry submitted successfully (prototype demonstration — no real booking created).'
        : 'Stay inquiry recorded (pending confirmation by front desk).',
      bookingBoundary: booking,
      data: inquiry,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A pending stay inquiry for this room category and date range already exists.',
      });
    }
    return next(error);
  }
};

// Authenticated customer's own stay inquiries (never matches records owned by another userId)
const listMyStayInquiries = async (req, res, next) => {
  try {
    const match = req.user.email
      ? { $or: [{ userId: req.user.id }, { userId: null, email: req.user.email }] }
      : { userId: req.user.id };
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const [items, total] = await Promise.all([
      stayInquiryModel.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit),
      stayInquiryModel.countDocuments(match),
    ]);
    return res.json({
      success: true,
      bookingBoundary: getPrototypeConfig().booking,
      data: items,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: list stay inquiries with pagination & filters
const listStayInquiries = async (req, res, next) => {
  try {
    const { status, roomCategory, search } = req.query;
    const filter = {};
    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (roomCategory && roomCategory !== 'All') {
      filter.roomCategory = String(roomCategory).trim();
    }
    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [{ guestName: regex }, { email: regex }, { phone: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [items, total] = await Promise.all([
      stayInquiryModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      stayInquiryModel.countDocuments(filter),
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

// Admin: update stay inquiry status + notify guest
const updateStayInquiryStatus = async (req, res, next) => {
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

    const updated = await stayInquiryModel.findByIdAndUpdate(id, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Stay inquiry not found.' });
    }

    if (['contacted', 'confirmed', 'cancelled'].includes(status)) {
      await dispatchNotification({
        type: 'stay_inquiry_status',
        recipient: updated.email,
        subject: `Stay Inquiry Update (${status.toUpperCase()}) — THE UTOPIA RESORT`,
        payload: {
          inquiryId: updated._id,
          roomCategory: updated.roomCategory,
          status,
          adminNotes: updated.adminNotes,
        },
      });
    }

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
