import express from 'express';
import authMiddleware from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import {
  addOrderNote,
  cancelOrder,
  exportOrdersCsv,
  getOrderAnalytics,
  getOrderById,
  listOrders,
  listUpiPayments,
  placeOrder,
  placeOrderCod,
  placeOrderUpi,
  rejectUpiPayment,
  submitUpiPayment,
  updateStatus,
  userOrders,
  verifyOrder,
  verifyUpiPayment,
} from '../controllers/orderController.js';

const orderRouter = express.Router();

// Admin routes
orderRouter.get('/list', authMiddleware, adminAuth, listOrders);
orderRouter.get('/export', authMiddleware, adminAuth, exportOrdersCsv);
orderRouter.get('/analytics', authMiddleware, adminAuth, getOrderAnalytics);
orderRouter.get('/upi/pending', authMiddleware, adminAuth, listUpiPayments);
orderRouter.patch('/:id/upi/verify', authMiddleware, adminAuth, verifyUpiPayment);
orderRouter.patch('/:id/upi/reject', authMiddleware, adminAuth, rejectUpiPayment);
orderRouter.post('/status', authMiddleware, adminAuth, updateStatus);
orderRouter.patch('/:id/status', authMiddleware, adminAuth, updateStatus);
orderRouter.post('/:id/notes', authMiddleware, adminAuth, addOrderNote);

// Customer routes
orderRouter.get('/my', authMiddleware, userOrders);
orderRouter.post('/userorders', authMiddleware, userOrders);
orderRouter.post('/place', authMiddleware, placeOrder);
orderRouter.post('/placecod', authMiddleware, placeOrderCod);
orderRouter.post('/placeupi', authMiddleware, placeOrderUpi);
orderRouter.post('/:id/upi-payment', authMiddleware, submitUpiPayment);
orderRouter.post('/verify', authMiddleware, verifyOrder);
orderRouter.post('/:id/cancel', authMiddleware, cancelOrder);
orderRouter.get('/:id', authMiddleware, getOrderById);

export default orderRouter;
