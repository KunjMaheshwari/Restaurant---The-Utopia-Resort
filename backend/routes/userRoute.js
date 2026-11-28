import express from 'express';
import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  getCustomerHistory,
  loginAdmin,
  loginUser,
  logoutAllSessions,
  logoutUser,
  refreshAccessToken,
  registerUser,
  resendVerification,
  resetPassword,
  updateCurrentUser,
  verifyEmail,
} from '../controllers/userController.js';
import authMiddleware from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';

const userRouter = express.Router();

// Public auth endpoints (rate-limited)
userRouter.post('/register', authLimiter, registerUser);
userRouter.post('/login', authLimiter, loginUser);
userRouter.post('/admin/login', authLimiter, loginAdmin);
userRouter.post('/refresh', authLimiter, refreshAccessToken);
userRouter.post('/forgot-password', authLimiter, forgotPassword);
userRouter.post('/reset-password', authLimiter, resetPassword);
userRouter.post('/verify-email', authLimiter, verifyEmail);

// Authenticated user endpoints
userRouter.post('/logout', authMiddleware, logoutUser);
userRouter.post('/logout-all', authMiddleware, logoutAllSessions);
userRouter.post('/resend-verification', authMiddleware, authLimiter, resendVerification);
userRouter.get('/me', authMiddleware, getCurrentUser);
userRouter.patch('/me', authMiddleware, updateCurrentUser);
userRouter.post('/change-password', authMiddleware, authLimiter, changePassword);
userRouter.get('/history', authMiddleware, getCustomerHistory);

export default userRouter;
