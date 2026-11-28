import express from 'express';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import {
  cancelOrder,
  getOrderAnalytics,
  getOrderById,
  listOrders,
  placeOrder,
  placeOrderCod,
  updateStatus,
  userOrders,
  verifyOrder,
} from '../controllers/orderController.js';

const orderRouter = express.Router();

// Admin routes
orderRouter.get('/list', authMiddleware, adminAuth, listOrders);
orderRouter.get('/analytics', authMiddleware, adminAuth, getOrderAnalytics);
orderRouter.post('/status', authMiddleware, adminAuth, updateStatus);
orderRouter.patch('/:id/status', authMiddleware, adminAuth, updateStatus);

// Customer routes
orderRouter.get('/my', authMiddleware, userOrders);
orderRouter.post('/userorders', authMiddleware, userOrders);
orderRouter.post('/place', authMiddleware, placeOrder);
orderRouter.post('/placecod', authMiddleware, placeOrderCod);
orderRouter.post('/verify', authMiddleware, verifyOrder);
orderRouter.post('/:id/cancel', authMiddleware, cancelOrder);
orderRouter.get('/:id', authMiddleware, getOrderById);

export default orderRouter;
