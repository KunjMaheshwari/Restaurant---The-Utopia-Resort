import express from 'express';
import {
  getCurrentUser,
  loginAdmin,
  loginUser,
  registerUser,
} from '../controllers/userController.js';
import authMiddleware from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';

const userRouter = express.Router();

userRouter.post('/register', authLimiter, registerUser);
userRouter.post('/login', authLimiter, loginUser);
userRouter.post('/admin/login', authLimiter, loginAdmin);
userRouter.get('/me', authMiddleware, getCurrentUser);

export default userRouter;
