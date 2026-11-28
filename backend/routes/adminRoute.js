import express from 'express';
import { listCustomers } from '../controllers/adminController.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';

const adminRouter = express.Router();

adminRouter.get('/customers', authMiddleware, adminAuth, listCustomers);

export default adminRouter;
