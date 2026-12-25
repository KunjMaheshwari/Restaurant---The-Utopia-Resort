import { getPrisma } from '../config/prisma.js';
import { getDeliveryChargeInr, getTaxRatePercent } from '../config/env.js';
import { isValidUuid } from '../utils/id.js';
import { toNum } from '../utils/prismaMappers.js';

const getOrLoadProfile = async (prisma, req) => {
  const authUserId = req.user.authUserId || req.user.id;
  const profile = await prisma.userProfile.findFirst({
    where: { OR: [{ authUserId }, { id: req.user.profileId || authUserId }] },
    select: { id: true, cartJson: true },
  });
  return profile;
};

const addToCart = async (req, res, next) => {
  try {
    const itemId = String(req.body.itemId || '').trim();
    if (!itemId || !isValidUuid(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemId is required.' });
    }
    const prisma = getPrisma();
    const foodItem = await prisma.foodItem.findUnique({
      where: { id: itemId },
      select: { id: true, name: true, available: true },
    });
    if (!foodItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found.' });
    }
    if (!foodItem.available) {
      return res.status(400).json({ success: false, message: `"${foodItem.name}" is currently unavailable.` });
    }

    const profile = await getOrLoadProfile(prisma, req);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }

    const current = profile.cartJson && typeof profile.cartJson === 'object' ? { ...profile.cartJson } : {};
    const nextQty = Math.min(50, (Number(current[itemId]) || 0) + 1);
    current[itemId] = nextQty;

    const updated = await prisma.userProfile.update({
      where: { id: profile.id },
      data: { cartJson: current },
      select: { cartJson: true },
    });

    return res.json({ success: true, message: 'Added To Cart', cartData: updated.cartJson || {} });
  } catch (error) {
    return next(error);
  }
};

const removeFromCart = async (req, res, next) => {
  try {
    const itemId = String(req.body.itemId || '').trim();
    const { removeAll } = req.body;
    if (!itemId || !isValidUuid(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid itemId is required.' });
    }
    const prisma = getPrisma();
    const profile = await getOrLoadProfile(prisma, req);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }

    const current = profile.cartJson && typeof profile.cartJson === 'object' ? { ...profile.cartJson } : {};
    if (removeAll || (Number(current[itemId]) || 0) <= 1) {
      delete current[itemId];
    } else {
      current[itemId] = Number(current[itemId]) - 1;
    }

    const updated = await prisma.userProfile.update({
      where: { id: profile.id },
      data: { cartJson: current },
      select: { cartJson: true },
    });

    return res.json({ success: true, message: 'Removed From Cart', cartData: updated.cartJson || {} });
  } catch (error) {
    return next(error);
  }
};

const clearCart = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const profile = await getOrLoadProfile(prisma, req);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { cartJson: {} },
    });
    return res.json({ success: true, message: 'Cart Cleared', cartData: {} });
  } catch (error) {
    return next(error);
  }
};

const getCart = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const profile = await getOrLoadProfile(prisma, req);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }
    return res.json({ success: true, cartData: profile.cartJson || {} });
  } catch (error) {
    return next(error);
  }
};

const validateCart = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const profile = await getOrLoadProfile(prisma, req);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'User profile not found.' });
    }

    const cartData = profile.cartJson && typeof profile.cartJson === 'object' ? profile.cartJson : {};
    const entries = Object.entries(cartData).filter(([id, qty]) => isValidUuid(id) && Number(qty) > 0);
    const ids = entries.map(([id]) => id);
    const foods = ids.length
      ? await prisma.foodItem.findMany({
          where: { id: { in: ids } },
          include: { category: { select: { name: true } } },
        })
      : [];
    const foodMap = new Map(foods.map((f) => [f.id, f]));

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
      if (!food.available) {
        issues.push({ itemId: id, name: food.name, reason: 'Item is currently unavailable.' });
        continue;
      }
      const price = toNum(food.price);
      const lineTotal = Number((price * quantity).toFixed(2));
      subtotal += lineTotal;
      validItems.push({
        _id: food.id,
        id: food.id,
        name: food.name,
        price,
        quantity,
        lineTotal,
        category: food.category?.name || '',
        image: food.imageUrl,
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
