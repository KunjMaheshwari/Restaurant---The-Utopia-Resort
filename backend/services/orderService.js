import validator from 'validator';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import { getDeliveryChargeInr, getTaxRatePercent } from '../config/env.js';
import { isValidObjectId } from '../middleware/errorHandler.js';
import { dispatchNotification } from './notificationService.js';
import { badRequest } from '../utils/AppError.js';
import { PHONE_REGEX } from '../utils/validators.js';

export const VALID_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  // Legacy values preserved for backward compatibility
  'Food Processing',
  'Out for delivery',
];

// Standard UPI UTR / transaction reference: 12-22 uppercase alphanumeric characters (NPCI standard is 12 digits)
export const UTR_REGEX = /^[A-Z0-9]{12,22}$/;

export const normalizeUtr = (raw) =>
  String(raw || '')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();

export const validateUtr = (raw) => {
  const normalized = normalizeUtr(raw);
  if (!UTR_REGEX.test(normalized)) {
    return {
      valid: false,
      message: 'Please enter a valid 12–22 character alphanumeric UPI Transaction Reference (UTR).',
    };
  }
  return { valid: true, value: normalized };
};

const ALLOWED_TRANSITIONS = {
  Pending: ['Pending', 'Confirmed', 'Preparing', 'Ready', 'Out for Delivery', 'Out for delivery', 'Delivered', 'Cancelled'],
  Confirmed: ['Confirmed', 'Preparing', 'Ready', 'Out for Delivery', 'Out for delivery', 'Delivered', 'Cancelled'],
  Preparing: ['Preparing', 'Ready', 'Out for Delivery', 'Out for delivery', 'Delivered', 'Cancelled'],
  Ready: ['Ready', 'Out for Delivery', 'Out for delivery', 'Delivered', 'Cancelled'],
  'Food Processing': ['Food Processing', 'Confirmed', 'Preparing', 'Ready', 'Out for delivery', 'Out for Delivery', 'Delivered', 'Cancelled'],
  'Out for delivery': ['Out for delivery', 'Out for Delivery', 'Delivered', 'Cancelled'],
  'Out for Delivery': ['Out for Delivery', 'Out for delivery', 'Delivered', 'Cancelled'],
  Delivered: ['Delivered'],
  Cancelled: ['Cancelled'],
};

export const validateDeliveryAddress = (address) => {
  if (!address || typeof address !== 'object') {
    return { valid: false, message: 'Complete delivery address is required.' };
  }
  const requiredFields = ['firstName', 'lastName', 'email', 'street', 'city', 'state', 'zipcode', 'phone'];
  const missing = requiredFields.filter((field) => String(address[field] || '').trim().length === 0);
  if (missing.length > 0) {
    return { valid: false, message: `Complete delivery address is required (missing: ${missing.join(', ')}).` };
  }
  if (!validator.isEmail(String(address.email).trim())) {
    return { valid: false, message: 'Valid delivery email address is required.' };
  }
  if (!PHONE_REGEX.test(String(address.phone).trim())) {
    return { valid: false, message: 'Valid delivery phone number is required.' };
  }
  return {
    valid: true,
    sanitized: {
      firstName: String(address.firstName).trim().slice(0, 60),
      lastName: String(address.lastName).trim().slice(0, 60),
      email: String(address.email).trim().toLowerCase().slice(0, 120),
      street: String(address.street).trim().slice(0, 200),
      city: String(address.city).trim().slice(0, 80),
      state: String(address.state).trim().slice(0, 80),
      zipcode: String(address.zipcode).trim().slice(0, 20),
      country: String(address.country || 'India').trim().slice(0, 80),
      phone: String(address.phone).trim().slice(0, 20),
    },
  };
};

export const isStatusTransitionAllowed = (currentStatus, nextStatus) => {
  if (!VALID_ORDER_STATUSES.includes(nextStatus)) return false;
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || VALID_ORDER_STATUSES;
  return allowed.includes(nextStatus);
};

// Always compute authoritative item list, snapshots, taxes & totals from MongoDB foodModel
export const buildAuthoritativeOrderItems = async (rawItems) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw badRequest('Cart is empty.');
  }

  // Merge duplicate item IDs safely so total quantity stays capped at 50 per item
  const mergedQuantities = new Map();
  for (const item of rawItems) {
    const id = item?._id || item?.foodId;
    const qty = Number(item?.quantity);
    if (!id || !isValidObjectId(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw badRequest('Invalid item or quantity in order.');
    }
    const key = String(id);
    const nextQty = (mergedQuantities.get(key) || 0) + qty;
    if (nextQty > 50) {
      throw badRequest('Maximum quantity per item is 50.');
    }
    mergedQuantities.set(key, nextQty);
  }

  const ids = Array.from(mergedQuantities.keys());
  const dbFoods = await foodModel.find({ _id: { $in: ids } });
  const foodMap = new Map(dbFoods.map((f) => [f._id.toString(), f]));

  const verifiedItems = [];
  let subtotal = 0;

  for (const [id, quantity] of mergedQuantities.entries()) {
    const food = foodMap.get(id);
    if (!food) {
      throw badRequest('One or more items in your cart no longer exist.');
    }
    if (food.available === false) {
      throw badRequest(`"${food.name}" is currently unavailable.`);
    }
    const lineTotal = Number((food.price * quantity).toFixed(2));
    subtotal += lineTotal;
    verifiedItems.push({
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

  const deliveryCharge = getDeliveryChargeInr();
  const taxRate = getTaxRatePercent();
  const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
  const totalAmount = Number((subtotal + taxAmount + deliveryCharge).toFixed(2));

  return {
    verifiedItems,
    subtotal: Number(subtotal.toFixed(2)),
    taxRate,
    taxAmount,
    deliveryCharge,
    totalAmount,
  };
};

// Idempotent Stripe webhook event processor (testable directly with test-mode event fixtures)
export const processStripeWebhookEvent = async (event) => {
  if (!event || !event.type || !event.data?.object) {
    return { handled: false, reason: 'Malformed event' };
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const orderId = session.client_reference_id || session.metadata?.orderId;
    if (orderId && isValidObjectId(orderId) && session.payment_status === 'paid') {
      const existing = await orderModel.findById(orderId).select('amount paymentStatus');
      if (!existing) {
        return { handled: false, reason: 'Order not found' };
      }

      // Verify currency & amount when provided by Stripe session
      if (session.currency && String(session.currency).toLowerCase() !== 'inr') {
        return { handled: false, reason: 'Currency mismatch' };
      }
      if (
        typeof session.amount_total === 'number' &&
        session.amount_total !== Math.round(existing.amount * 100)
      ) {
        return { handled: false, reason: 'Amount mismatch' };
      }

      const updated = await orderModel.findOneAndUpdate(
        { _id: orderId, paymentStatus: { $ne: 'paid' } },
        {
          $set: { payment: true, paymentStatus: 'paid', stripeSessionId: session.id },
          $push: {
            statusHistory: {
              status: 'Payment Verified (Stripe)',
              updatedAt: new Date(),
              updatedBy: 'stripe-webhook',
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
      return { handled: true, action: 'marked_paid', orderId, updated: Boolean(updated) };
    }
    return { handled: false, reason: 'Unpaid or missing orderId' };
  }

  if (event.type === 'checkout.session.expired') {
    const session = event.data.object;
    const orderId = session.client_reference_id || session.metadata?.orderId;
    if (orderId && isValidObjectId(orderId)) {
      const updated = await orderModel.findOneAndUpdate(
        { _id: orderId, payment: false },
        {
          $set: {
            paymentStatus: 'failed',
            status: 'Cancelled',
            cancelledAt: new Date(),
            cancellationReason: 'Stripe checkout session expired',
            cancelledBy: 'stripe-webhook',
          },
          $push: {
            statusHistory: {
              status: 'Cancelled',
              updatedAt: new Date(),
              updatedBy: 'stripe-webhook',
              note: 'Checkout session expired',
            },
          },
        },
        { new: true }
      );
      return { handled: true, action: 'marked_expired', orderId, updated: Boolean(updated) };
    }
  }

  return { handled: false, reason: `Unhandled event type: ${event.type}` };
};
