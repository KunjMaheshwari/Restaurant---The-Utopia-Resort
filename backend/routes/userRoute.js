import express from 'express';
import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  getCustomerEventInquiries,
  getCustomerHistory,
  getCustomerOrderById,
  getCustomerOrders,
  getCustomerProfile,
  getCustomerReservations,
  getCustomerStayInquiries,
  getDevLastOtp,
  loginAdmin,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshAccessToken,
  registerUser,
  requestEmailOtp,
  resendVerification,
  resetPassword,
  updateCurrentUser,
  verifyEmail,
  verifyEmailOtp,
} from '../controllers/userController.js';
import authMiddleware from '../middleware/auth.js';
import {
  authLimiter,
  otpRequestEmailLimiter,
  otpRequestIpLimiter,
  otpVerifyLimiter,
} from '../middleware/rateLimit.js';

const userRouter = express.Router();

// Public auth endpoints (rate-limited)
userRouter.post('/register', authLimiter, registerUser);
userRouter.post('/login', authLimiter, loginUser);
userRouter.post('/admin/login', authLimiter, loginAdmin);
userRouter.post('/request-otp', otpRequestIpLimiter, otpRequestEmailLimiter, requestEmailOtp);
userRouter.post('/verify-otp', otpVerifyLimiter, verifyEmailOtp);
userRouter.get('/dev/last-otp', getDevLastOtp);
userRouter.post('/refresh', authLimiter, refreshAccessToken);
userRouter.post('/forgot-password', authLimiter, forgotPassword);
userRouter.post('/reset-password', authLimiter, resetPassword);
userRouter.post('/verify-email', authLimiter, verifyEmail);

// Authenticated user endpoints
userRouter.post('/logout', authMiddleware, logoutUser);
userRouter.post('/logout-all', authMiddleware, logoutAllSessions);
userRouter.post('/resend-verification', authMiddleware, authLimiter, resendVerification);
userRouter.get('/me', authMiddleware, getCurrentUser);
userRouter.get('/profile', authMiddleware, getCustomerProfile);
userRouter.patch('/me', authMiddleware, updateCurrentUser);
userRouter.post('/change-password', authMiddleware, authLimiter, changePassword);
userRouter.get('/history', authMiddleware, getCustomerHistory);
userRouter.get('/orders', authMiddleware, getCustomerOrders);
userRouter.get('/orders/:id', authMiddleware, getCustomerOrderById);
userRouter.get('/reservations', authMiddleware, getCustomerReservations);
userRouter.get('/stay-inquiries', authMiddleware, getCustomerStayInquiries);
userRouter.get('/event-inquiries', authMiddleware, getCustomerEventInquiries);

export default userRouter;
