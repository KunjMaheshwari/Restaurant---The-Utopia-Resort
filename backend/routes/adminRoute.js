import express from 'express';
import {
  createAdminUser,
  getCustomerById,
  getDashboardSummary,
  listCustomers,
  updateCustomerStatus,
} from '../controllers/adminController.js';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';

const adminRouter = express.Router();

adminRouter.use(authMiddleware, adminAuth);

adminRouter.get('/dashboard', getDashboardSummary);
adminRouter.get('/customers', listCustomers);
adminRouter.get('/customers/:id', getCustomerById);
adminRouter.patch('/customers/:id/status', updateCustomerStatus);
adminRouter.post('/users/admin', createAdminUser);

export default adminRouter;
