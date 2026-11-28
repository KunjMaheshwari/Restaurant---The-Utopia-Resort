import express from 'express';
import {
  createEventInquiry,
  listEventInquiries,
  listMyEventInquiries,
  updateEventInquiryStatus,
} from '../controllers/eventController.js';
import authMiddleware from '../middleware/auth.js';
import optionalAuth from '../middleware/optionalAuth.js';
import adminAuth from '../middleware/adminAuth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';

const eventRouter = express.Router();

eventRouter.post('/inquiries', inquiryLimiter, optionalAuth, createEventInquiry);
eventRouter.get('/inquiries/my', authMiddleware, listMyEventInquiries);

// Admin routes
eventRouter.get('/inquiries', authMiddleware, adminAuth, listEventInquiries);
eventRouter.patch('/inquiries/:id/status', authMiddleware, adminAuth, updateEventInquiryStatus);

export default eventRouter;
