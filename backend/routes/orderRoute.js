import express from 'express';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import {
  getOrderAnalytics,
  listOrders,
  placeOrder,
  placeOrderCod,
  updateStatus,
  userOrders,
  verifyOrder,
} from '../controllers/orderController.js';

const orderRouter = express.Router();

orderRouter.get('/list', authMiddleware, adminAuth, listOrders);
orderRouter.get('/analytics', authMiddleware, adminAuth, getOrderAnalytics);
orderRouter.post('/status', authMiddleware, adminAuth, updateStatus);

orderRouter.post('/userorders', authMiddleware, userOrders);
orderRouter.post('/place', authMiddleware, placeOrder);
orderRouter.post('/placecod', authMiddleware, placeOrderCod);
orderRouter.post('/verify', authMiddleware, verifyOrder);

export default orderRouter;
