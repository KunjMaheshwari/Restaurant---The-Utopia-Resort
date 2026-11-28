import userModel from '../models/userModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';

const addToCart = async (req, res, next) => {
  try {
    const { itemId } = req.body;
    if (!itemId || !isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemId is required.' });
    }

    const userData = await userModel.findById(req.user.id);
    if (!userData) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const cartData = { ...(userData.cartData || {}) };
    cartData[itemId] = Math.min(50, (cartData[itemId] || 0) + 1);

    await userModel.findByIdAndUpdate(req.user.id, { cartData });
    return res.json({ success: true, message: 'Added To Cart', cartData });
  } catch (error) {
    return next(error);
  }
};

const removeFromCart = async (req, res, next) => {
  try {
    const { itemId, removeAll } = req.body;
    if (!itemId || !isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemId is required.' });
    }

    const userData = await userModel.findById(req.user.id);
    if (!userData) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const cartData = { ...(userData.cartData || {}) };
    if (removeAll) {
      delete cartData[itemId];
    } else if (cartData[itemId] > 1) {
      cartData[itemId] -= 1;
    } else {
      delete cartData[itemId];
    }

    await userModel.findByIdAndUpdate(req.user.id, { cartData });
    return res.json({ success: true, message: 'Removed From Cart', cartData });
  } catch (error) {
    return next(error);
  }
};

const clearCart = async (req, res, next) => {
  try {
    await userModel.findByIdAndUpdate(req.user.id, { cartData: {} });
    return res.json({ success: true, message: 'Cart Cleared', cartData: {} });
  } catch (error) {
    return next(error);
  }
};

const getCart = async (req, res, next) => {
  try {
    const userData = await userModel.findById(req.user.id);
    if (!userData) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({ success: true, cartData: userData.cartData || {} });
  } catch (error) {
    return next(error);
  }
};

export { addToCart, removeFromCart, clearCart, getCart };
