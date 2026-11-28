import express from 'express';
import {
  createStayInquiry,
  getRoomById,
  listMyStayInquiries,
  listRooms,
  listStayInquiries,
  updateStayInquiryStatus,
} from '../controllers/accommodationController.js';
import authMiddleware from '../middleware/auth.js';
import optionalAuth from '../middleware/optionalAuth.js';
import adminAuth from '../middleware/adminAuth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';

const accommodationRouter = express.Router();

accommodationRouter.get('/rooms', listRooms);
accommodationRouter.get('/rooms/:id', getRoomById);
accommodationRouter.post('/inquiries', inquiryLimiter, optionalAuth, createStayInquiry);
accommodationRouter.get('/inquiries/my', authMiddleware, listMyStayInquiries);

// Admin routes
accommodationRouter.get('/inquiries', authMiddleware, adminAuth, listStayInquiries);
accommodationRouter.patch('/inquiries/:id/status', authMiddleware, adminAuth, updateStayInquiryStatus);

export default accommodationRouter;
