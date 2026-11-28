import express from 'express';
import {
  createStayInquiry,
  listRooms,
  listStayInquiries,
  updateStayInquiryStatus,
} from '../controllers/accommodationController.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';

const accommodationRouter = express.Router();

accommodationRouter.get('/rooms', listRooms);
accommodationRouter.post('/inquiries', inquiryLimiter, createStayInquiry);
accommodationRouter.get('/inquiries', authMiddleware, adminAuth, listStayInquiries);
accommodationRouter.patch('/inquiries/:id/status', authMiddleware, adminAuth, updateStayInquiryStatus);

export default accommodationRouter;
