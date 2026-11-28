import express from 'express';
import {
  createReservation,
  listReservations,
  updateReservationStatus,
} from '../controllers/reservationController.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import { inquiryLimiter } from '../middleware/rateLimit.js';

const reservationRouter = express.Router();

reservationRouter.post('/', inquiryLimiter, createReservation);
reservationRouter.get('/', authMiddleware, adminAuth, listReservations);
reservationRouter.patch('/:id/status', authMiddleware, adminAuth, updateReservationStatus);

export default reservationRouter;
