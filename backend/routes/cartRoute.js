import express from 'express';
import {
  addToCart,
  clearCart,
  getCart,
  removeFromCart,
  validateCart,
} from '../controllers/cartController.js';
import authMiddleware from '../middleware/auth.js';

const cartRouter = express.Router();

cartRouter.post('/get', authMiddleware, getCart);
cartRouter.post('/add', authMiddleware, addToCart);
cartRouter.post('/remove', authMiddleware, removeFromCart);
cartRouter.post('/clear', authMiddleware, clearCart);
cartRouter.post('/validate', authMiddleware, validateCart);

export default cartRouter;
