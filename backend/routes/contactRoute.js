import express from 'express';
import {
  createContactMessage,
  listContactMessages,
  updateContactStatus,
} from '../controllers/contactController.js';
import authMiddleware from '../middleware/auth.js';
import optionalAuth from '../middleware/optionalAuth.js';
import adminAuth from '../middleware/adminAuth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';

const contactRouter = express.Router();

contactRouter.post('/', inquiryLimiter, optionalAuth, createContactMessage);

// Admin routes
contactRouter.get('/', authMiddleware, adminAuth, listContactMessages);
contactRouter.patch('/:id/status', authMiddleware, adminAuth, updateContactStatus);

export default contactRouter;
