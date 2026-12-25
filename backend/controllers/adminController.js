import validator from 'validator';
import { getPrisma } from '../config/prisma.js';
import { isValidUuid } from '../utils/id.js';
import {
  mapEventInquiry,
  mapOrder,
  mapReservation,
  mapRoomBooking,
  mapUserProfile,
  toNum,
} from '../utils/prismaMappers.js';
import { buildDashboardMetrics } from '../services/dashboardService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const getDashboardSummary = async (req, res, next) => {
  try {
    const metrics = await buildDashboardMetrics({
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    return res.json({ success: true, data: metrics });
  } catch (error) {
    return next(error);
  }
};

const listCustomers = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const { search, isActive } = req.query;
    const where = {};
    if (isActive === 'true') where.isActive = true;
    else if (isActive === 'false') where.isActive = false;
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const [users, total, adminRows] = await Promise.all([
      prisma.userProfile.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.userProfile.count({ where }),
      prisma.adminUser.findMany({ where: { isActive: true }, select: { email: true, authUserId: true } }),
    ]);

    const adminEmails = new Set(adminRows.map((a) => a.email.toLowerCase()));
    const profileIds = users.map((u) => u.id);
    const orderAgg = profileIds.length
      ? await prisma.foodOrder.groupBy({
          by: ['userProfileId'],
          where: { userProfileId: { in: profileIds }, orderStatus: { not: 'Cancelled' } },
          _count: { _all: true },
          _sum: { grandTotal: true },
        })
      : [];
    const statsMap = new Map(orderAgg.map((s) => [s.userProfileId, s]));

    const enriched = users.map((u) => {
      const s = statsMap.get(u.id);
      const role = adminEmails.has(u.email.toLowerCase()) ? 'admin' : 'customer';
      return {
        ...mapUserProfile(u, role),
        orderCount: s?._count._all || 0,
        totalSpent: Number(toNum(s?._sum.grandTotal).toFixed(2)),
      };
    });

    return res.json({
      success: true,
      data: enriched,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID.' });
    }
    const prisma = getPrisma();
    const user = await prisma.userProfile.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const matchOwner = { OR: [{ userProfileId: id }, { email: user.email }] };
    const [orders, reservations, roomBookings, eventInquiries, adminRow] = await Promise.all([
      prisma.foodOrder.findMany({
        where: matchOwner,
        include: { items: true, payments: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.tableReservation.findMany({ where: matchOwner, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.roomBooking.findMany({
        where: matchOwner,
        include: { roomCategory: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.eventInquiry.findMany({ where: matchOwner, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.adminUser.findFirst({ where: { email: user.email, isActive: true }, select: { id: true } }),
    ]);

    return res.json({
      success: true,
      data: {
        user: mapUserProfile(user, adminRow ? 'admin' : 'customer'),
        orders: orders.map(mapOrder),
        reservations: reservations.map(mapReservation),
        stayInquiries: roomBookings.map(mapRoomBooking),
        roomBookings: roomBookings.map(mapRoomBooking),
        eventInquiries: eventInquiries.map(mapEventInquiry),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const updateCustomerStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (!isValidUuid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID.' });
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive boolean is required.' });
    }
    if (id === req.user.profileId && !isActive) {
      return res.status(400).json({ success: false, message: 'Administrators cannot deactivate their own account.' });
    }
    const prisma = getPrisma();
    const updated = await prisma.userProfile.update({
      where: { id },
      data: { isActive },
    });
    return res.json({
      success: true,
      message: isActive ? 'Account reactivated.' : 'Account deactivated.',
      data: mapUserProfile(updated),
    });
  } catch (error) {
    return next(error);
  }
};

const createAdminUser = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name (2-80 characters).' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const prisma = getPrisma();
    const existing = await prisma.adminUser.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An administrator with this email already exists.' });
    }

    const admin = await prisma.adminUser.create({
      data: {
        email,
        displayName: name,
        role: 'admin',
        isActive: true,
        provisionedBy: req.user?.email || 'admin',
      },
    });
    return res.status(201).json({
      success: true,
      message: 'Administrator allowlist entry created. User can now sign in via Supabase Email OTP.',
      data: { id: admin.id, email: admin.email, displayName: admin.displayName, role: admin.role },
    });
  } catch (error) {
    return next(error);
  }
};

export {
  getDashboardSummary,
  listCustomers,
  getCustomerById,
  updateCustomerStatus,
  createAdminUser,
};
