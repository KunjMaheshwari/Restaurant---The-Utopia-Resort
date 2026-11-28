import Stripe from 'stripe';
import orderModel from '../models/orderModel.js';
import userModel from '../models/userModel.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from '../services/notificationService.js';
import {
  buildAuthoritativeOrderItems,
  isStatusTransitionAllowed,
  processStripeWebhookEvent,
  VALID_ORDER_STATUSES,
  validateDeliveryAddress,
} from '../services/orderService.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex, parseDateRangeFilter } from '../utils/validators.js';
import { isPrototypeMode } from '../config/prototypeConfig.js';

const CURRENCY = 'inr';

const getFrontendUrl = (req) =>
  (process.env.FRONTEND_URL || req.get('origin') || 'http://localhost:5173').replace(/\/$/, '');

const getStripe = () =>
  !isPrototypeMode() && process.env.STRIPE_SECRET_KEY
    ? new Stripe(process.env.STRIPE_SECRET_KEY)
    : null;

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

    const addressCheck = validateDeliveryAddress(req.body.address);
    if (!addressCheck.valid) {
      return res.status(400).json({ success: false, message: addressCheck.message });
    }

    const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existing = await orderModel.findOne({ userId: req.user.id, idempotencyKey });
      if (existing) {
        return res.json({ success: true, orderId: existing._id, message: 'Order already initiated.' });
      }
    }

    const { verifiedItems, subtotal, taxRate, taxAmount, deliveryCharge, totalAmount } =
      await buildAuthoritativeOrderItems(req.body.items);

    newOrder = new orderModel({
      userId: req.user.id,
      items: verifiedItems,
      subtotal,
      taxRate,
      taxAmount,
      deliveryCharge,
      amount: totalAmount,
      address: addressCheck.sanitized,
      payment: false,
      paymentMethod: 'Stripe',
      paymentStatus: 'pending',
      statusHistory: [{ status: 'Food Processing', updatedAt: new Date(), updatedBy: req.user.id }],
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

    if (taxAmount > 0) {
      line_items.push({
        price_data: {
          currency: CURRENCY,
          product_data: { name: `GST (${taxRate}%)` },
          unit_amount: Math.round(taxAmount * 100),
        },
        quantity: 1,
      });
    }

    if (deliveryCharge > 0) {
      line_items.push({
        price_data: {
          currency: CURRENCY,
          product_data: { name: 'Delivery Charge' },
          unit_amount: Math.round(deliveryCharge * 100),
        },
        quantity: 1,
      });
    }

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
    if (error?.code === 11000 && req.body.idempotencyKey) {
      const existing = await orderModel.findOne({
        userId: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      });
      if (existing) {
        return res.json({ success: true, orderId: existing._id, message: 'Order already initiated.' });
      }
    }
    return next(error);
  }
};

// Place Order via Cash on Delivery
const placeOrderCod = async (req, res, next) => {
  try {
    const addressCheck = validateDeliveryAddress(req.body.address);
    if (!addressCheck.valid) {
      return res.status(400).json({ success: false, message: addressCheck.message });
    }

    const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existing = await orderModel.findOne({ userId: req.user.id, idempotencyKey });
      if (existing) {
        return res.json({ success: true, message: 'Order already placed.', order: existing });
      }
    }

    const { verifiedItems, subtotal, taxRate, taxAmount, deliveryCharge, totalAmount } =
      await buildAuthoritativeOrderItems(req.body.items);

    const newOrder = new orderModel({
      userId: req.user.id,
      items: verifiedItems,
      subtotal,
      taxRate,
      taxAmount,
      deliveryCharge,
      amount: totalAmount,
      address: addressCheck.sanitized,
      payment: false,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      statusHistory: [{ status: 'Food Processing', updatedAt: new Date(), updatedBy: req.user.id }],
      idempotencyKey,
    });

    await newOrder.save();
    await userModel.findByIdAndUpdate(req.user.id, { cartData: {} });

    await dispatchNotification({
      type: 'order_confirmation',
      recipient: addressCheck.sanitized.email,
      subject: `Order Confirmed (#${String(newOrder._id).slice(-6).toUpperCase()}) — THE UTOPIA RESORT`,
      payload: { orderId: newOrder._id, amount: totalAmount, paymentMethod: 'COD' },
    });

    return res.status(201).json({ success: true, message: 'Order Placed', order: newOrder });
  } catch (error) {
    if (error?.code === 11000 && req.body.idempotencyKey) {
      const existing = await orderModel.findOne({
        userId: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      });
      if (existing) {
        return res.json({ success: true, message: 'Order already placed.', order: existing });
      }
    }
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

    if (success === 'true' || success === true) {
      const stripe = getStripe();
      if (!stripe || !session_id) {
        return res.status(400).json({
          success: false,
          message: 'Payment verification requires a valid Stripe checkout session.',
        });
      }

      const session = await stripe.checkout.sessions.retrieve(session_id);
      const sessionOrderId = session.client_reference_id || session.metadata?.orderId;
      const expectedAmountPaise = Math.round(order.amount * 100);
      const currencyOk = !session.currency || String(session.currency).toLowerCase() === CURRENCY;
      const amountOk =
        typeof session.amount_total !== 'number' || session.amount_total === expectedAmountPaise;

      if (
        sessionOrderId !== orderId ||
        order.stripeSessionId !== session_id ||
        session.payment_status !== 'paid' ||
        !currencyOk ||
        !amountOk
      ) {
        return res.status(400).json({ success: false, message: 'Payment could not be verified.' });
      }

      // Atomic transition prevents duplicate notifications when racing with Stripe webhook
      const updated = await orderModel.findOneAndUpdate(
        { _id: orderId, paymentStatus: { $ne: 'paid' } },
        {
          $set: { payment: true, paymentStatus: 'paid' },
          $push: {
            statusHistory: {
              status: 'Payment Verified (Stripe)',
              updatedAt: new Date(),
              updatedBy: req.user.id,
            },
          },
        },
        { new: true }
      );

      if (updated && updated.address?.email) {
        await dispatchNotification({
          type: 'order_paid',
          recipient: updated.address.email,
          subject: `Payment Received (#${String(updated._id).slice(-6).toUpperCase()}) — THE UTOPIA RESORT`,
          payload: { orderId: updated._id, amount: updated.amount, paymentMethod: 'Stripe' },
        });
      }

      return res.json({ success: true, message: 'Paid' });
    }

    // Cancelled checkout: atomic guard preserves paid orders & audit trail
    await orderModel.findOneAndUpdate(
      { _id: orderId, payment: false, status: 'Food Processing' },
      {
        $set: {
          paymentStatus: 'cancelled',
          status: 'Cancelled',
          cancelledAt: new Date(),
          cancellationReason: 'Checkout cancelled by customer',
          cancelledBy: req.user.id,
        },
        $push: {
          statusHistory: {
            status: 'Cancelled',
            updatedAt: new Date(),
            updatedBy: req.user.id,
            note: 'Checkout cancelled',
          },
        },
      }
    );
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
    await processStripeWebhookEvent(event);
    return res.json({ received: true });
  } catch {
    return res.status(500).json({ success: false, message: 'Webhook processing failed.' });
  }
};

// Get single order (owner or admin)
const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }
    const order = await orderModel.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (order.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view this order.' });
    }
    return res.json({ success: true, data: order });
  } catch (error) {
    return next(error);
  }
};

// Cancel order (customer can cancel while Food Processing; admin can cancel any non-Delivered order)
const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    }

    const order = await orderModel.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    if (order.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this order.' });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Order is already cancelled.' });
    }
    if (order.status === 'Delivered') {
      return res.status(400).json({ success: false, message: 'Delivered orders cannot be cancelled.' });
    }
    if (!isAdmin && order.status !== 'Food Processing') {
      return res.status(400).json({
        success: false,
        message: 'Order can only be cancelled while it is still being processed.',
      });
    }

    const reason = String(req.body?.reason || 'Cancelled by request').trim().slice(0, 300);
    const allowedStatusesForCancel = isAdmin
      ? ['Food Processing', 'Out for delivery']
      : ['Food Processing'];

    const setFields = {
      status: 'Cancelled',
      cancelledAt: new Date(),
      cancellationReason: reason,
      cancelledBy: req.user.id,
    };
    if (!order.payment) {
      setFields.paymentStatus = 'cancelled';
    }

    // Atomic conditional update prevents race between customer cancel and admin dispatch
    const updated = await orderModel.findOneAndUpdate(
      { _id: id, status: { $in: allowedStatusesForCancel } },
      {
        $set: setFields,
        $push: {
          statusHistory: {
            status: 'Cancelled',
            updatedAt: new Date(),
            updatedBy: req.user.id,
            note: reason,
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'Order status changed concurrently and can no longer be cancelled.',
      });
    }

    if (updated.address?.email) {
      await dispatchNotification({
        type: 'order_cancelled',
        recipient: updated.address.email,
        subject: `Order Cancelled (#${String(updated._id).slice(-6).toUpperCase()}) — THE UTOPIA RESORT`,
        payload: { orderId: updated._id, reason },
      });
    }

    return res.json({ success: true, message: 'Order cancelled.', data: updated });
  } catch (error) {
    return next(error);
  }
};

// Customer's own order history (with optional pagination)
const userOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const [orders, total] = await Promise.all([
      orderModel.find({ userId: req.user.id }).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
      orderModel.countDocuments({ userId: req.user.id }),
    ]);
    return res.json({
      success: true,
      data: orders,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: List all orders with search, status filter, date filter, and pagination
const listOrders = async (req, res, next) => {
  try {
    const { status, search, startDate, endDate, paymentMethod } = req.query;
    const filter = {};

    if (status && status !== 'All' && VALID_ORDER_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (paymentMethod && ['COD', 'Stripe'].includes(paymentMethod)) {
      filter.paymentMethod = paymentMethod;
    }

    const dateRange = parseDateRangeFilter(startDate, endDate);
    if (dateRange) {
      filter.date = dateRange;
    }

    if (search && String(search).trim()) {
      const escaped = escapeRegex(String(search).trim());
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [
        { 'address.firstName': regex },
        { 'address.lastName': regex },
        { 'address.phone': regex },
        { 'address.email': regex },
        { 'items.name': regex },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });

    const [orders, total] = await Promise.all([
      orderModel.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
      orderModel.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: orders,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: Update order status with lifecycle validation & notifications
const updateStatus = async (req, res, next) => {
  try {
    const orderId = req.body.orderId || req.params.id;
    const { status, note } = req.body;
    if (!orderId || !isValidObjectId(orderId)) {
      return res.status(400).json({ success: false, message: 'Valid orderId is required.' });
    }
    if (!VALID_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status.' });
    }

    const order = await orderModel.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    if (!isStatusTransitionAllowed(order.status, status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition order from "${order.status}" to "${status}".`,
      });
    }

    const previousStatus = order.status;
    const setFields = { status };
    if (status === 'Delivered') {
      setFields.payment = true;
      setFields.paymentStatus = 'paid';
    } else if (status === 'Cancelled') {
      setFields.cancelledAt = new Date();
      setFields.cancelledBy = req.user.id;
      if (!order.payment) setFields.paymentStatus = 'cancelled';
    }

    // Optimistic atomic transition guard prevents concurrent conflicting admin updates
    const updated = await orderModel.findOneAndUpdate(
      { _id: orderId, status: previousStatus },
      {
        $set: setFields,
        $push: {
          statusHistory: {
            status,
            updatedAt: new Date(),
            updatedBy: req.user.id,
            note: note ? String(note).trim().slice(0, 200) : '',
          },
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'Order was updated concurrently by another request. Please refresh and retry.',
      });
    }

    if (updated.address?.email && ['Out for delivery', 'Delivered', 'Cancelled'].includes(status)) {
      await dispatchNotification({
        type: 'order_status_update',
        recipient: updated.address.email,
        subject: `Order ${status} (#${String(updated._id).slice(-6).toUpperCase()}) — THE UTOPIA RESORT`,
        payload: { orderId: updated._id, status },
      });
    }

    return res.json({ success: true, message: 'Status Updated', data: updated });
  } catch (error) {
    return next(error);
  }
};

// Admin: Real operational order metrics from MongoDB (with optional date filtering)
const getOrderAnalytics = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const filter = {};
    const dateRange = parseDateRangeFilter(req.query?.startDate, req.query?.endDate);
    if (dateRange) filter.date = dateRange;

    const [allOrders, recentOrders] = await Promise.all([
      orderModel.find(filter).select('amount status date payment paymentStatus paymentMethod items'),
      orderModel.find(filter).sort({ date: -1, createdAt: -1 }).limit(6),
    ]);

    let totalSales = 0;
    let todaysOrders = 0;
    let pendingOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    const itemCounts = new Map();

    for (const order of allOrders) {
      if (order.status !== 'Cancelled') {
        totalSales += Number(order.amount || 0);
      } else {
        cancelledOrders += 1;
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
        cancelledOrders,
        totalSales: Number(totalSales.toFixed(2)),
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
  getOrderById,
  cancelOrder,
  userOrders,
  listOrders,
  updateStatus,
  getOrderAnalytics,
};
