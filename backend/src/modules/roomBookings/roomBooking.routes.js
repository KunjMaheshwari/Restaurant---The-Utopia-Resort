import express from 'express';
import authMiddleware from '../../../middleware/auth.js';
import adminAuth from '../../../middleware/adminAuth.js';
import { inquiryLimiter } from '../../../middleware/rateLimit.js';
import {
  adminAddNote,
  adminExportCsv,
  adminGetStats,
  adminListBookings,
  adminSetAvailability,
  adminUpdatePayment,
  adminUpdateStatus,
  cancelBooking,
  checkAvailability,
  getBookingById,
  getMyBookings,
  getRooms,
  submitBooking,
} from './roomBooking.controller.js';

const roomBookingRouter = express.Router();

// Public catalog & availability check
roomBookingRouter.get('/rooms', getRooms);
roomBookingRouter.get('/availability', checkAvailability);

// Admin routes (mounted before /:id to avoid route collision)
roomBookingRouter.get('/admin/stats', authMiddleware, adminAuth, adminGetStats);
roomBookingRouter.get('/admin/export', authMiddleware, adminAuth, adminExportCsv);
roomBookingRouter.get('/admin/all', authMiddleware, adminAuth, adminListBookings);
roomBookingRouter.put('/admin/availability', authMiddleware, adminAuth, adminSetAvailability);
roomBookingRouter.patch('/:id/status', authMiddleware, adminAuth, adminUpdateStatus);
roomBookingRouter.patch('/:id/payment', authMiddleware, adminAuth, adminUpdatePayment);
roomBookingRouter.post('/:id/notes', authMiddleware, adminAuth, adminAddNote);

// Authenticated customer routes
roomBookingRouter.post('/', inquiryLimiter, authMiddleware, submitBooking);
roomBookingRouter.get('/my', authMiddleware, getMyBookings);
roomBookingRouter.post('/:id/cancel', authMiddleware, cancelBooking);
roomBookingRouter.get('/:id', authMiddleware, getBookingById);

export default roomBookingRouter;
