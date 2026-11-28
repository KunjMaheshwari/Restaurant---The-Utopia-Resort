import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { getDeliveryChargeInr, getTaxRatePercent } from '../config/env.js';

const addToCart = async (req, res, next) => {
  try {
    const itemId = String(req.body.itemId || '').trim();
    if (!itemId || !isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemId is required.' });
    }

    const foodItem = await foodModel.findById(itemId).select('name available').lean();
    if (!foodItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }
    if (foodItem.available === false) {
      return res.status(400).json({ success: false, message: `"${foodItem.name}" is currently unavailable.` });
    }

    const field = `cartData.${itemId}`;
    // Atomic increment capped at 50 prevents lost updates when adding different items concurrently
    let updated = await userModel
      .findOneAndUpdate(
        {
          _id: req.user.id,
          $or: [{ [field]: { $exists: false } }, { [field]: { $lt: 50 } }],
        },
        { $inc: { [field]: 1 } },
        { new: true }
      )
      .select('cartData');

    if (!updated) {
      updated = await userModel.findById(req.user.id).select('cartData');
      if (!updated) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }
    }

    return res.json({ success: true, message: 'Added To Cart', cartData: updated.cartData || {} });
  } catch (error) {
    return next(error);
  }
};

const removeFromCart = async (req, res, next) => {
  try {
    const itemId = String(req.body.itemId || '').trim();
    const { removeAll } = req.body;
    if (!itemId || !isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemId is required.' });
    }

    const field = `cartData.${itemId}`;
    let updated;

    if (removeAll) {
      updated = await userModel
        .findByIdAndUpdate(req.user.id, { $unset: { [field]: '' } }, { new: true })
        .select('cartData');
    } else {
      updated = await userModel
        .findOneAndUpdate(
          { _id: req.user.id, [field]: { $gt: 1 } },
          { $inc: { [field]: -1 } },
          { new: true }
        )
        .select('cartData');
      if (!updated) {
        updated = await userModel
          .findByIdAndUpdate(req.user.id, { $unset: { [field]: '' } }, { new: true })
          .select('cartData');
      }
    }

    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.json({ success: true, message: 'Removed From Cart', cartData: updated.cartData || {} });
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

// Validate authenticated user's cart against live MongoDB menu & compute authoritative totals
const validateCart = async (req, res, next) => {
  try {
    const userData = await userModel.findById(req.user.id).select('cartData');
    if (!userData) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const cartData = userData.cartData || {};
    const entries = Object.entries(cartData).filter(([id, qty]) => isValidObjectId(id) && Number(qty) > 0);
    const ids = entries.map(([id]) => id);
    const foods = ids.length ? await foodModel.find({ _id: { $in: ids } }) : [];
    const foodMap = new Map(foods.map((f) => [f._id.toString(), f]));

    const validItems = [];
    const issues = [];
    let subtotal = 0;

    for (const [id, rawQty] of entries) {
      const quantity = Math.min(50, Math.max(1, Math.round(Number(rawQty))));
      const food = foodMap.get(id);
      if (!food) {
        issues.push({ itemId: id, reason: 'Item no longer exists on the menu.' });
        continue;
      }
      if (food.available === false) {
        issues.push({ itemId: id, name: food.name, reason: 'Item is currently unavailable.' });
        continue;
      }
      const lineTotal = Number((food.price * quantity).toFixed(2));
      subtotal += lineTotal;
      validItems.push({
        _id: food._id.toString(),
        name: food.name,
        price: food.price,
        quantity,
        lineTotal,
        category: food.category,
        image: food.image,
        isVegetarian: food.isVegetarian !== false,
      });
    }

    const deliveryCharge = validItems.length > 0 ? getDeliveryChargeInr() : 0;
    const taxRate = getTaxRatePercent();
    const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount + deliveryCharge).toFixed(2));

    return res.json({
      success: true,
      valid: issues.length === 0 && validItems.length > 0,
      items: validItems,
      issues,
      pricing: {
        subtotal: Number(subtotal.toFixed(2)),
        taxRate,
        taxAmount,
        deliveryCharge,
        totalAmount,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export { addToCart, removeFromCart, clearCart, getCart, validateCart };
