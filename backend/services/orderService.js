import validator from 'validator';
import { getPrisma } from '../config/prisma.js';
import { getDeliveryChargeInr, getTaxRatePercent } from '../config/env.js';
import { isValidUuid } from '../utils/id.js';
import { toNum } from '../utils/prismaMappers.js';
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
  // Legacy labels accepted cleanly from existing UI
  'Food Processing',
  'Out for delivery',
];

export const toPrismaOrderStatus = (raw) => {
  const s = String(raw || '').trim();
  if (s === 'Food Processing') return 'Preparing';
  if (s === 'Out for delivery' || s === 'Out for Delivery') return 'OutForDelivery';
  return s;
};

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
  Pending: ['Pending', 'Confirmed', 'Preparing', 'Ready', 'OutForDelivery', 'Delivered', 'Cancelled'],
  Confirmed: ['Confirmed', 'Preparing', 'Ready', 'OutForDelivery', 'Delivered', 'Cancelled'],
  Preparing: ['Preparing', 'Ready', 'OutForDelivery', 'Delivered', 'Cancelled'],
  Ready: ['Ready', 'OutForDelivery', 'Delivered', 'Cancelled'],
  OutForDelivery: ['OutForDelivery', 'Delivered', 'Cancelled'],
  Delivered: ['Delivered'],
  Cancelled: ['Cancelled'],
};

export const isStatusTransitionAllowed = (currentStatus, nextStatus) => {
  const cur = toPrismaOrderStatus(currentStatus);
  const nxt = toPrismaOrderStatus(nextStatus);
  const allowed = ALLOWED_TRANSITIONS[cur] || [];
  return allowed.includes(nxt);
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

export const buildAuthoritativeOrderItems = async (rawItems) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw badRequest('Cart is empty.');
  }

  const mergedQuantities = new Map();
  for (const item of rawItems) {
    const id = String(item?._id || item?.id || item?.foodId || '').trim();
    const qty = Number(item?.quantity);
    if (!id || !isValidUuid(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw badRequest('Invalid item or quantity in order.');
    }
    const nextQty = (mergedQuantities.get(id) || 0) + qty;
    if (nextQty > 50) throw badRequest('Maximum quantity per item is 50.');
    mergedQuantities.set(id, nextQty);
  }

  const prisma = getPrisma();
  const ids = Array.from(mergedQuantities.keys());
  const dbFoods = await prisma.foodItem.findMany({
    where: { id: { in: ids } },
    include: { category: { select: { name: true } } },
  });
  const foodMap = new Map(dbFoods.map((f) => [f.id, f]));

  const verifiedItems = [];
  let subtotal = 0;

  for (const [id, quantity] of mergedQuantities.entries()) {
    const food = foodMap.get(id);
    if (!food) throw badRequest('One or more items in your cart no longer exist.');
    if (!food.available) throw badRequest(`"${food.name}" is currently unavailable.`);
    const unitPrice = toNum(food.price);
    const lineTotal = Number((unitPrice * quantity).toFixed(2));
    subtotal += lineTotal;
    verifiedItems.push({
      foodItemId: food.id,
      itemName: food.name,
      category: food.category?.name || '',
      unitPrice: unitPrice.toFixed(2),
      quantity,
      lineTotal: lineTotal.toFixed(2),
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

export const processStripeWebhookEvent = async (event) => {
  if (!event || !event.type || !event.data?.object) {
    return { handled: false, reason: 'Malformed event' };
  }

  const prisma = getPrisma();
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const orderId = session.client_reference_id || session.metadata?.orderId;
    if (orderId && isValidUuid(orderId) && session.payment_status === 'paid') {
      const existing = await prisma.foodOrder.findUnique({ where: { id: orderId } });
      if (!existing) return { handled: false, reason: 'Order not found' };
      if (existing.paymentStatus === 'Verified') {
        return { handled: true, action: 'already_paid', orderId, updated: false };
      }

      await prisma.$transaction(async (tx) => {
        await tx.foodOrder.update({
          where: { id: orderId },
          data: { paymentStatus: 'Verified' },
        });
        await tx.foodPayment.updateMany({
          where: { orderId },
          data: { paymentStatus: 'Verified', stripeSessionId: session.id, verifiedAt: new Date() },
        });
      });

      if (existing.email) {
        await dispatchNotification({
          type: 'order_paid',
          recipient: existing.email,
          subject: `Payment Received (${existing.orderReference}) — THE UTOPIA RESORT`,
          payload: { orderReference: existing.orderReference, amount: toNum(existing.grandTotal), paymentMethod: 'Stripe' },
        });
      }
      return { handled: true, action: 'marked_paid', orderId, updated: true };
    }
    return { handled: false, reason: 'Unpaid or missing orderId' };
  }

  return { handled: false, reason: `Unhandled event type: ${event.type}` };
};
