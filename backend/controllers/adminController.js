import validator from 'validator';
import userModel from '../models/userModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { hashPassword, sanitizeUser, validatePasswordStrength } from '../services/authService.js';
import { buildDashboardMetrics } from '../services/dashboardService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/validators.js';

// Unified Admin Dashboard Analytics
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

// Paginated customer directory with order stats (no password hashes)
const listCustomers = async (req, res, next) => {
  try {
    const { search, role, isActive } = req.query;
    const filter = {};
    if (role && ['customer', 'admin'].includes(role)) {
      filter.role = role;
    }
    if (isActive === 'true') {
      filter.isActive = { $ne: false };
    } else if (isActive === 'false') {
      filter.isActive = false;
    }
    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 200 });

    const [users, total] = await Promise.all([
      userModel
        .find(filter)
        .select('name email phone role isActive emailVerified lastLoginAt createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      userModel.countDocuments(filter),
    ]);

    // Single aggregation to attach order counts and total spend without N+1 queries
    const userIds = users.map((u) => u._id.toString());
    const orderStats = userIds.length
      ? await orderModel.aggregate([
          { $match: { userId: { $in: userIds }, status: { $ne: 'Cancelled' } } },
          {
            $group: {
              _id: '$userId',
              orderCount: { $sum: 1 },
              totalSpent: { $sum: '$amount' },
            },
          },
        ])
      : [];
    const statsMap = new Map(orderStats.map((s) => [s._id, s]));

    const enriched = users.map((u) => {
      const stats = statsMap.get(u._id.toString());
      return {
        ...u,
        orderCount: stats?.orderCount || 0,
        totalSpent: Number((stats?.totalSpent || 0).toFixed(2)),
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

// Detailed customer view with full activity history
const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID.' });
    }

    const user = await userModel.findById(id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const matchOwner = { $or: [{ userId: id }, { email: user.email }] };
    const [orders, reservations, stayInquiries, eventInquiries] = await Promise.all([
      orderModel.find({ userId: id }).sort({ date: -1, createdAt: -1 }).limit(50),
      reservationModel.find(matchOwner).sort({ createdAt: -1 }).limit(50),
      stayInquiryModel.find(matchOwner).sort({ createdAt: -1 }).limit(50),
      eventInquiryModel.find(matchOwner).sort({ createdAt: -1 }).limit(50),
    ]);

    return res.json({
      success: true,
      data: {
        user: sanitizeUser(user),
        orders,
        reservations,
        stayInquiries,
        eventInquiries,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Activate / deactivate customer account (invalidates active sessions when deactivated)
const updateCustomerStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID.' });
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive boolean is required.' });
    }
    if (id === req.user.id && !isActive) {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot deactivate their own account.',
      });
    }

    const updateDoc = isActive
      ? { $set: { isActive: true } }
      : { $set: { isActive: false, refreshTokens: [] }, $inc: { tokenVersion: 1 } };

    const updated = await userModel.findByIdAndUpdate(id, updateDoc, { new: true }).select('-password');
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    return res.json({
      success: true,
      message: isActive ? 'Account reactivated.' : 'Account deactivated.',
      data: sanitizeUser(updated),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin-only secure administrator creation
const createAdminUser = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: 'Please enter a valid name (2-80 characters).' });
    }
    if (!validator.isEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) {
      return res.status(400).json({ success: false, message: passwordErr });
    }

    const existing = await userModel.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const hashedPassword = await hashPassword(password);
    const admin = await userModel.create({
      name,
      email,
      password: hashedPassword,
      role: 'admin',
      emailVerified: true,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Administrator account created.',
      data: sanitizeUser(admin),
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
