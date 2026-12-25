import { getPrisma } from '../config/prisma.js';
import { isValidUuid } from '../utils/id.js';
import {
  mapEventInquiry,
  mapOrder,
  mapReservation,
  mapRoomBooking,
  mapUserProfile,
} from '../utils/prismaMappers.js';
import { PHONE_REGEX } from '../utils/validators.js';

const getCurrentUser = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const profile = await prisma.userProfile.findFirst({
      where: { OR: [{ authUserId }, { id: req.user.profileId || authUserId }] },
    });
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }
    return res.json({ success: true, user: mapUserProfile(profile, req.user.role) });
  } catch (error) {
    return next(error);
  }
};

const getCustomerProfile = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const profile = await prisma.userProfile.findFirst({
      where: { OR: [{ authUserId }, { id: req.user.profileId || authUserId }] },
    });
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }
    const mapped = mapUserProfile(profile, req.user.role);
    return res.json({ success: true, profile: mapped, user: mapped });
  } catch (error) {
    return next(error);
  }
};

const updateCurrentUser = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const existing = await prisma.userProfile.findFirst({
      where: { OR: [{ authUserId }, { id: req.user.profileId || authUserId }] },
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }

    const data = {};
    if (req.body.name !== undefined || req.body.fullName !== undefined) {
      const fullName = String(req.body.fullName ?? req.body.name ?? '').trim();
      if (fullName.length < 2 || fullName.length > 80) {
        return res.status(400).json({ success: false, message: 'Name must be between 2 and 80 characters.' });
      }
      data.fullName = fullName;
    }
    if (req.body.phone !== undefined) {
      const phone = String(req.body.phone).trim();
      if (phone && !PHONE_REGEX.test(phone)) {
        return res.status(400).json({ success: false, message: 'Please enter a valid phone number.' });
      }
      data.phone = phone;
    }
    if (req.body.address && typeof req.body.address === 'object') {
      data.street = String(req.body.address.street || '').trim().slice(0, 200);
      data.city = String(req.body.address.city || '').trim().slice(0, 80);
      data.state = String(req.body.address.state || '').trim().slice(0, 80);
      data.zipcode = String(req.body.address.zipcode || '').trim().slice(0, 20);
      data.country = String(req.body.address.country || 'India').trim().slice(0, 80);
    }

    const updated = await prisma.userProfile.update({ where: { id: existing.id }, data });
    return res.json({ success: true, message: 'Profile updated.', user: mapUserProfile(updated, req.user.role) });
  } catch (error) {
    return next(error);
  }
};

const logoutUser = (_req, res) => {
  // Supabase Auth handles token revocation & session sign-out on the client/auth server
  return res.json({ success: true, message: 'Logged out successfully.' });
};

const getCustomerHistory = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const email = req.user.email;
    const inquiryOwner = email ? { OR: [{ authUserId }, { authUserId: null, email }] } : { authUserId };

    const [orders, reservations, roomBookings, eventInquiries] = await Promise.all([
      prisma.foodOrder.findMany({
        where: { authUserId },
        include: { items: true, payments: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.tableReservation.findMany({ where: inquiryOwner, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.roomBooking.findMany({
        where: { authUserId },
        include: { roomCategory: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.eventInquiry.findMany({ where: inquiryOwner, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);

    return res.json({
      success: true,
      data: {
        orders: orders.map(mapOrder),
        reservations: reservations.map(mapReservation),
        roomBookings: roomBookings.map(mapRoomBooking),
        stayInquiries: roomBookings.map(mapRoomBooking),
        eventInquiries: eventInquiries.map(mapEventInquiry),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getCustomerOrders = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const orders = await prisma.foodOrder.findMany({
      where: { authUserId },
      include: { items: true, payments: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ success: true, data: orders.map(mapOrder) });
  } catch (error) {
    return next(error);
  }
};

const getCustomerOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const order = await prisma.foodOrder.findFirst({
      where: { id, authUserId },
      include: { items: true, payments: true },
    });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    return res.json({ success: true, data: mapOrder(order) });
  } catch (error) {
    return next(error);
  }
};

const getCustomerReservations = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const reservations = await prisma.tableReservation.findMany({
      where: { authUserId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ success: true, data: reservations.map(mapReservation) });
  } catch (error) {
    return next(error);
  }
};

const getCustomerStayInquiries = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const bookings = await prisma.roomBooking.findMany({
      where: { authUserId },
      include: { roomCategory: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ success: true, data: bookings.map(mapRoomBooking) });
  } catch (error) {
    return next(error);
  }
};

const getCustomerEventInquiries = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const eventInquiries = await prisma.eventInquiry.findMany({
      where: { authUserId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ success: true, data: eventInquiries.map(mapEventInquiry) });
  } catch (error) {
    return next(error);
  }
};

export {
  getCurrentUser,
  getCustomerProfile,
  updateCurrentUser,
  logoutUser,
  getCustomerHistory,
  getCustomerOrders,
  getCustomerOrderById,
  getCustomerReservations,
  getCustomerStayInquiries,
  getCustomerEventInquiries,
};
