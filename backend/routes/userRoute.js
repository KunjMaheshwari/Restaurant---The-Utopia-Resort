import express from 'express';
import {
  getCurrentUser,
  getCustomerEventInquiries,
  getCustomerHistory,
  getCustomerOrderById,
  getCustomerOrders,
  getCustomerProfile,
  getCustomerReservations,
  getCustomerStayInquiries,
  logoutUser,
  updateCurrentUser,
} from '../controllers/userController.js';
import authMiddleware from '../middleware/auth.js';

const userRouter = express.Router();

// All authentication (Email OTP / session / refresh) is handled exclusively by Supabase Auth.
userRouter.post('/logout', authMiddleware, logoutUser);
userRouter.get('/me', authMiddleware, getCurrentUser);
userRouter.get('/profile', authMiddleware, getCustomerProfile);
userRouter.patch('/me', authMiddleware, updateCurrentUser);
userRouter.get('/history', authMiddleware, getCustomerHistory);
userRouter.get('/orders', authMiddleware, getCustomerOrders);
userRouter.get('/orders/:id', authMiddleware, getCustomerOrderById);
userRouter.get('/reservations', authMiddleware, getCustomerReservations);
userRouter.get('/stay-inquiries', authMiddleware, getCustomerStayInquiries);
userRouter.get('/event-inquiries', authMiddleware, getCustomerEventInquiries);

export default userRouter;
