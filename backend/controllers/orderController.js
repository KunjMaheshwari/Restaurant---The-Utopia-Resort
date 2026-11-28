import Stripe from 'stripe';
import orderModel from '../models/orderModel.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import { DELIVERY_CHARGE_INR } from '../config/env.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';

const CURRENCY = 'inr';
const VALID_STATUSES = ['Food Processing', 'Out for delivery', 'Delivered', 'Cancelled'];

const getFrontendUrl = (req) =>
  process.env.FRONTEND_URL || req.get('origin') || 'http://localhost:5173';

const getStripe = () =>
  process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

const validateAddress = (address) => {
  if (!address || typeof address !== 'object') return false;
  const requiredFields = ['firstName', 'lastName', 'email', 'street', 'city', 'state', 'zipcode', 'phone'];
  return requiredFields.every((field) => String(address[field] || '').trim().length > 0);
};

// Always compute authoritative item list & totals from MongoDB foodModel (never trust client prices)
const buildAuthoritativeOrderItems = async (rawItems) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    const err = new Error('Cart is empty.');
    err.statusCode = 400;
    throw err;
  }

  const normalized = [];
  const ids = [];

  for (const item of rawItems) {
    const id = item?._id || item?.foodId;
    const qty = Number(item?.quantity);
    if (!id || !isValidObjectId(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      const err = new Error('Invalid item or quantity in order.');
      err.statusCode = 400;
      throw err;
    }
    ids.push(id);
    normalized.push({ id: String(id), quantity: qty });
  }

  const dbFoods = await foodModel.find({ _id: { $in: ids } });
  const foodMap = new Map(dbFoods.map((f) => [f._id.toString(), f]));

  const verifiedItems = [];
  let subtotal = 0;

  for (const entry of normalized) {
    const food = foodMap.get(entry.id);
    if (!food) {
      const err = new Error('One or more items in your cart no longer exist.');
      err.statusCode = 400;
      throw err;
    }
    if (food.available === false) {
      const err = new Error(`"${food.name}" is currently unavailable.`);
      err.statusCode = 400;
      throw err;
    }
    const lineTotal = food.price * entry.quantity;
    subtotal += lineTotal;
    verifiedItems.push({
      _id: food._id.toString(),
      name: food.name,
      price: food.price,
      quantity: entry.quantity,
      category: food.category,
      image: food.image,
    });
  }

  const totalAmount = subtotal + DELIVERY_CHARGE_INR;
  return { verifiedItems, subtotal, deliveryCharge: DELIVERY_CHARGE_INR, totalAmount };
};

// Place Order via Stripe Checkout
const placeOrder = async (req, res, next) => {
  let newOrder;
  try {
    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({
        success: false,
        message: 'Online card payments are not configured right now. Please use Cash on Delivery.',
      });
    }

    if (!validateAddress(req.body.address)) {
      return res.status(400).json({ success: false, message: 'Complete delivery address is required.' });
    }

    const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existing = await orderModel.findOne({ userId: req.user.id, idempotencyKey });
      if (existing) {
        return res.json({ success: true, orderId: existing._id, message: 'Order already initiated.' });
      }
    }

    const { verifiedItems, deliveryCharge, totalAmount } = await buildAuthoritativeOrderItems(req.body.items);

    newOrder = new orderModel({
      userId: req.user.id,
      items: verifiedItems,
      amount: totalAmount,
      deliveryCharge,
      address: req.body.address,
      payment: false,
      paymentMethod: 'Stripe',
      paymentStatus: 'pending',
      idempotencyKey,
    });
    await newOrder.save();

    const line_items = verifiedItems.map((item) => ({
      price_data: {
        currency: CURRENCY,
        product_data: { name: item.name },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity,
    }));

    line_items.push({
      price_data: {
        currency: CURRENCY,
        product_data: { name: 'Delivery Charge' },
        unit_amount: Math.round(deliveryCharge * 100),
      },
      quantity: 1,
    });

    const session = await stripe.checkout.sessions.create({
      success_url: `${getFrontendUrl(req)}/verify?success=true&orderId=${newOrder._id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${getFrontendUrl(req)}/verify?success=false&orderId=${newOrder._id}`,
      line_items,
      mode: 'payment',
      client_reference_id: newOrder._id.toString(),
      metadata: { orderId: newOrder._id.toString(), userId: req.user.id },
    });

    newOrder.stripeSessionId = session.id;
    await newOrder.save();
    await userModel.findByIdAndUpdate(req.user.id, { cartData: {} });

    return res.json({ success: true, session_url: session.url, orderId: newOrder._id });
  } catch (error) {
    if (newOrder && !newOrder.stripeSessionId) {
      await orderModel.findByIdAndDelete(newOrder._id).catch(() => {});
    }
    return next(error);
  }
};

// Place Order via Cash on Delivery
const placeOrderCod = async (req, res, next) => {
  try {
    if (!validateAddress(req.body.address)) {
      return res.status(400).json({ success: false, message: 'Complete delivery address is required.' });
    }

    const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existing = await orderModel.findOne({ userId: req.user.id, idempotencyKey });
      if (existing) {
        return res.json({ success: true, message: 'Order already placed.', order: existing });
      }
    }

    const { verifiedItems, deliveryCharge, totalAmount } = await buildAuthoritativeOrderItems(req.body.items);

    const newOrder = new orderModel({
      userId: req.user.id,
      items: verifiedItems,
      amount: totalAmount,
      deliveryCharge,
      address: req.body.address,
      payment: false,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      idempotencyKey,
    });

    await newOrder.save();
    await userModel.findByIdAndUpdate(req.user.id, { cartData: {} });

    if (req.body.address?.email) {
      await dispatchNotification({
        type: 'order_confirmation',
        recipient: req.body.address.email,
        subject: `Order Confirmed (#${String(newOrder._id).slice(-6).toUpperCase()}) — THE UTOPIA RESORT`,
        payload: { orderId: newOrder._id, amount: totalAmount, paymentMethod: 'COD' },
      });
    }

    return res.status(201).json({ success: true, message: 'Order Placed', order: newOrder });
  } catch (error) {
    return next(error);
  }
};

// Verify Stripe Payment (authenticated owner + mandatory Stripe session verification)
const verifyOrder = async (req, res, next) => {
  try {
    const { orderId, success, session_id } = req.body;
    if (!orderId || !isValidObjectId(orderId) || typeof success === 'undefined') {
      return res.status(400).json({ success: false, message: 'Invalid verification request.' });
    }

    const order = await orderModel.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to verify this order.' });
    }

    if (order.payment && order.paymentStatus === 'paid') {
      return res.json({ success: true, message: 'Paid' });
    }

    if (success === 'true') {
      const stripe = getStripe();
      if (!stripe || !session_id) {
        return res.status(400).json({
          success: false,
          message: 'Payment verification requires a valid Stripe checkout session.',
        });
      }

      const session = await stripe.checkout.sessions.retrieve(session_id);
      const sessionOrderId = session.client_reference_id || session.metadata?.orderId;
      if (
        sessionOrderId !== orderId ||
        order.stripeSessionId !== session_id ||
        session.payment_status !== 'paid'
      ) {
        return res.status(400).json({ success: false, message: 'Payment could not be verified.' });
      }

      order.payment = true;
      order.paymentStatus = 'paid';
      await order.save();
      return res.json({ success: true, message: 'Paid' });
    }

    // Cancelled checkout: preserve audit trail instead of deleting paid orders
    if (!order.payment) {
      order.paymentStatus = 'cancelled';
      order.status = 'Cancelled';
      await order.save();
    }
    return res.json({ success: false, message: 'Payment was cancelled.' });
  } catch (error) {
    return next(error);
  }
};

// Signed Stripe Webhook Handler (idempotent)
const stripeWebhook = async (req, res) => {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return res.status(503).json({ success: false, message: 'Stripe webhook is not configured.' });
  }

  const signature = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    return res.status(400).json({ success: false, message: `Webhook signature error: ${err.message}` });
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const orderId = session.client_reference_id || session.metadata?.orderId;
      if (orderId && isValidObjectId(orderId) && session.payment_status === 'paid') {
        await orderModel.findOneAndUpdate(
          { _id: orderId, paymentStatus: { $ne: 'paid' } },
          { payment: true, paymentStatus: 'paid', stripeSessionId: session.id }
        );
      }
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object;
      const orderId = session.client_reference_id || session.metadata?.orderId;
      if (orderId && isValidObjectId(orderId)) {
        await orderModel.findOneAndUpdate(
          { _id: orderId, payment: false },
          { paymentStatus: 'failed', status: 'Cancelled' }
        );
      }
    }
    return res.json({ received: true });
  } catch {
    return res.status(500).json({ success: false, message: 'Webhook processing failed.' });
  }
};

// Customer's own order history
const userOrders = async (req, res, next) => {
  try {
    const orders = await orderModel.find({ userId: req.user.id }).sort({ date: -1, createdAt: -1 });
    return res.json({ success: true, data: orders });
  } catch (error) {
    return next(error);
  }
};

// Admin: List all orders with search, status filter, date filter, and pagination
const listOrders = async (req, res, next) => {
  try {
    const { status, search, startDate, endDate, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (status && status !== 'All' && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }

    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [
        { 'address.firstName': regex },
        { 'address.lastName': regex },
        { 'address.phone': regex },
        { 'address.email': regex },
        { 'items.name': regex },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total] = await Promise.all([
      orderModel.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limitNum),
      orderModel.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: orders,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: Update order status
const updateStatus = async (req, res, next) => {
  try {
    const { orderId, status } = req.body;
    if (!orderId || !isValidObjectId(orderId)) {
      return res.status(400).json({ success: false, message: 'Valid orderId is required.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status.' });
    }

    const updates = { status };
    if (status === 'Delivered') {
      updates.payment = true;
      updates.paymentStatus = 'paid';
    }

    const updated = await orderModel.findByIdAndUpdate(orderId, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    return res.json({ success: true, message: 'Status Updated', data: updated });
  } catch (error) {
    return next(error);
  }
};

// Admin: Real operational metrics from MongoDB
const getOrderAnalytics = async (_req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [allOrders, recentOrders] = await Promise.all([
      orderModel.find({}).select('amount status date payment paymentStatus items'),
      orderModel.find({}).sort({ date: -1, createdAt: -1 }).limit(6),
    ]);

    let totalSales = 0;
    let todaysOrders = 0;
    let pendingOrders = 0;
    let completedOrders = 0;
    const itemCounts = new Map();

    for (const order of allOrders) {
      if (order.status !== 'Cancelled') {
        totalSales += Number(order.amount || 0);
      }
      if (order.date && new Date(order.date) >= startOfToday) {
        todaysOrders += 1;
      }
      if (order.status === 'Delivered') {
        completedOrders += 1;
      } else if (order.status !== 'Cancelled') {
        pendingOrders += 1;
      }
      for (const item of order.items || []) {
        if (!item?.name) continue;
        const prev = itemCounts.get(item.name) || { name: item.name, quantity: 0, revenue: 0 };
        prev.quantity += Number(item.quantity || 1);
        prev.revenue += Number(item.price || 0) * Number(item.quantity || 1);
        itemCounts.set(item.name, prev);
      }
    }

    const popularItems = Array.from(itemCounts.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    return res.json({
      success: true,
      data: {
        totalOrders: allOrders.length,
        todaysOrders,
        pendingOrders,
        completedOrders,
        totalSales,
        recentOrders,
        popularItems,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export {
  placeOrder,
  placeOrderCod,
  verifyOrder,
  stripeWebhook,
  userOrders,
  listOrders,
  updateStatus,
  getOrderAnalytics,
};
