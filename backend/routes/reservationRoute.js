import express from 'express';
import {
  cancelMyReservation,
  createReservation,
  listMyReservations,
  listReservations,
  updateReservationStatus,
} from '../controllers/reservationController.js';
import authMiddleware from '../middleware/auth.js';
import optionalAuth from '../middleware/optionalAuth.js';
import adminAuth from '../middleware/adminAuth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';

const reservationRouter = express.Router();

reservationRouter.post('/', inquiryLimiter, optionalAuth, createReservation);
reservationRouter.get('/my', authMiddleware, listMyReservations);
reservationRouter.patch('/:id/cancel', authMiddleware, cancelMyReservation);

// Admin routes
reservationRouter.get('/', authMiddleware, adminAuth, listReservations);
reservationRouter.patch('/:id/status', authMiddleware, adminAuth, updateReservationStatus);

export default reservationRouter;
