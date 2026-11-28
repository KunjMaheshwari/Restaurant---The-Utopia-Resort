import validator from 'validator';
import stayInquiryModel from '../models/stayInquiryModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';

const VERIFIED_ROOMS = [
  {
    id: 'suite-room',
    name: 'Suite Room',
    image: '/assets/rooms/suite-room.jpg',
    description:
      'Spacious signature suite crafted for elevated royal comfort, tasteful interiors, and tranquil views.',
  },
  {
    id: 'premier-room',
    name: 'Premier Room',
    image: '/assets/rooms/premier-room.jpg',
    description:
      'Over 300 square feet with two king-sized double beds and lush greenery views — ideal for family vacations.',
  },
  {
    id: 'cottage-family-room',
    name: 'Cottage Family Room',
    image: '/assets/rooms/cottage-family-room.jpg',
    description:
      'Surrounded by lush greenery and serene water bodies for relaxing family retreats.',
  },
  {
    id: 'deluxe-room',
    name: 'Deluxe Room',
    image: '/assets/rooms/deluxe-room.jpg',
    description:
      'Designed for modern travelers seeking leisurely comfort with a spacious Queen-size bed.',
  },
  {
    id: 'interconnected-room',
    name: 'Interconnected Room',
    image: '/assets/rooms/interconnected-room.jpg',
    description:
      'Adjoining rooms with private balcony views overlooking manicured gardens.',
  },
];

const listRooms = (_req, res) =>
  res.json({
    success: true,
    bookingBoundary: {
      liveInventoryProvider: 'ResAvenue',
      bookingUrl: 'https://bookings.resavenue.com/resBooking/search?regCode=VGTT0420',
      note: 'Internal stay inquiries are pending until manually confirmed by front desk.',
    },
    data: VERIFIED_ROOMS,
  });

const createStayInquiry = async (req, res, next) => {
  try {
    const guestName = String(req.body.guestName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const roomCategory = String(req.body.roomCategory || '').trim();
    const checkIn = String(req.body.checkIn || '').trim();
    const checkOut = String(req.body.checkOut || '').trim();
    const adults = Number(req.body.adults || 2);
    const children = Number(req.body.children || 0);
    const specialRequests = String(req.body.specialRequests || '').trim();

    if (guestName.length < 2) {
      return res.status(400).json({ success: false, message: 'Valid guest name is required.' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }
    if (!/^\+?[0-9\s\-()]{10,18}$/.test(phone)) {
      return res.status(400).json({ success: false, message: 'Valid phone number is required.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) || checkOut < checkIn) {
      return res.status(400).json({ success: false, message: 'Valid check-in and check-out dates are required.' });
    }

    const validNames = VERIFIED_ROOMS.map((r) => r.name);
    if (!validNames.includes(roomCategory)) {
      return res.status(400).json({ success: false, message: 'Please select a valid room category.' });
    }

    const inquiry = await stayInquiryModel.create({
      guestName,
      email,
      phone,
      roomCategory,
      checkIn,
      checkOut,
      adults: Math.max(1, Math.min(20, Math.round(adults))),
      children: Math.max(0, Math.min(20, Math.round(children))),
      specialRequests: specialRequests.slice(0, 600),
      status: 'pending',
    });

    await dispatchNotification({
      type: 'stay_inquiry',
      recipient: email,
      subject: `THE UTOPIA RESORT — ${roomCategory} Inquiry Received`,
      payload: { inquiryId: inquiry._id },
    });

    return res.status(201).json({
      success: true,
      message: 'Stay inquiry recorded (pending confirmation by front desk).',
      data: inquiry,
    });
  } catch (error) {
    return next(error);
  }
};

const listStayInquiries = async (_req, res, next) => {
  try {
    const items = await stayInquiryModel.find({}).sort({ createdAt: -1 }).limit(100);
    return res.json({ success: true, data: items });
  } catch (error) {
    return next(error);
  }
};

const updateStayInquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry ID.' });
    }
    if (!['pending', 'contacted', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }
    const updated = await stayInquiryModel.findByIdAndUpdate(id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Stay inquiry not found.' });
    }
    return res.json({ success: true, message: 'Stay inquiry updated.', data: updated });
  } catch (error) {
    return next(error);
  }
};

export { listRooms, createStayInquiry, listStayInquiries, updateStayInquiryStatus };
