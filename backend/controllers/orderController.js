import { getPrisma } from '../config/prisma.js';
import { isPrototypeMode } from '../config/prototypeConfig.js';
import { isValidUuid } from '../utils/id.js';
import { mapOrder, toNum } from '../utils/prismaMappers.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { parseDateRangeFilter } from '../utils/validators.js';
import { generateOrderReference } from '../src/utils/reference.js';
import { toCsv } from '../src/utils/csv.js';
import { dispatchNotification } from '../services/notificationService.js';
import {
  buildAuthoritativeOrderItems,
  isStatusTransitionAllowed,
  processStripeWebhookEvent,
  toPrismaOrderStatus,
  VALID_ORDER_STATUSES,
  validateDeliveryAddress,
  validateUtr,
} from '../services/orderService.js';

const ORDER_INCLUDE = {
  items: true,
  payments: { orderBy: { createdAt: 'desc' } },
};

const resolveProfileId = async (prisma, req) => {
  if (req.user?.profileId) return req.user.profileId;
  const authUserId = req.user?.authUserId || req.user?.id;
  if (!authUserId) return null;
  const prof = await prisma.userProfile.findUnique({ where: { authUserId }, select: { id: true } });
  return prof?.id || null;
};

const placeOrder = async (_req, res) => {
  return res.status(503).json({
    success: false,
    message: 'Online card payments are disabled in Prototype Mode. Please use COD or UPI QR.',
  });
};

const placeOrderCod = async (req, res, next) => {
  try {
    const addressCheck = validateDeliveryAddress(req.body.address);
    if (!addressCheck.valid) {
      return res.status(400).json({ success: false, message: addressCheck.message });
    }
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const userProfileId = await resolveProfileId(prisma, req);
    const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey).trim().slice(0, 120) : null;

    if (idempotencyKey && userProfileId) {
      const existing = await prisma.foodOrder.findFirst({
        where: { userProfileId, idempotencyKey },
        include: ORDER_INCLUDE,
      });
      if (existing) {
        return res.json({ success: true, message: 'Order already placed.', order: mapOrder(existing) });
      }
    }

    const { verifiedItems, subtotal, taxRate, taxAmount, deliveryCharge, totalAmount } =
      await buildAuthoritativeOrderItems(req.body.items);

    const addr = addressCheck.sanitized;
    const now = new Date();
    const created = await prisma.$transaction(async (tx) => {
      const order = await tx.foodOrder.create({
        data: {
          orderReference: generateOrderReference(),
          userProfileId,
          authUserId,
          customerName: `${addr.firstName} ${addr.lastName}`.trim(),
          email: addr.email,
          phone: addr.phone,
          deliveryStreet: addr.street,
          deliveryCity: addr.city,
          deliveryState: addr.state,
          deliveryZipcode: addr.zipcode,
          deliveryCountry: addr.country,
          subtotal: subtotal.toFixed(2),
          taxRate: taxRate.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          discount: '0.00',
          deliveryCharge: deliveryCharge.toFixed(2),
          grandTotal: totalAmount.toFixed(2),
          paymentMethod: 'COD',
          paymentStatus: 'Pending',
          orderStatus: 'Pending',
          specialInstructions: String(req.body.specialInstructions || '').trim().slice(0, 500),
          statusHistoryJson: [{ status: 'Pending', updatedAt: now.toISOString(), updatedBy: authUserId }],
          idempotencyKey,
          items: { create: verifiedItems },
          payments: {
            create: {
              paymentMethod: 'COD',
              paymentStatus: 'Pending',
              amount: totalAmount.toFixed(2),
            },
          },
        },
        include: ORDER_INCLUDE,
      });

      if (userProfileId) {
        await tx.userProfile.update({ where: { id: userProfileId }, data: { cartJson: {} } });
      }
      return order;
    });

    await dispatchNotification({
      type: 'order_confirmation',
      recipient: addr.email,
      subject: `Order Received (${created.orderReference}) — THE UTOPIA RESORT`,
      payload: { orderReference: created.orderReference, amount: totalAmount, paymentMethod: 'COD' },
    });

    return res.status(201).json({ success: true, message: 'Order Placed', order: mapOrder(created) });
  } catch (error) {
    return next(error);
  }
};

const placeOrderUpi = async (req, res, next) => {
  try {
    const addressCheck = validateDeliveryAddress(req.body.address);
    if (!addressCheck.valid) {
      return res.status(400).json({ success: false, message: addressCheck.message });
    }
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const userProfileId = await resolveProfileId(prisma, req);
    const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey).trim().slice(0, 120) : null;

    if (idempotencyKey && userProfileId) {
      const existing = await prisma.foodOrder.findFirst({
        where: { userProfileId, idempotencyKey },
        include: ORDER_INCLUDE,
      });
      if (existing) {
        return res.json({ success: true, message: 'Order already placed.', order: mapOrder(existing) });
      }
    }

    let normalizedUtr = null;
    if (req.body.upiTransactionReference !== undefined && String(req.body.upiTransactionReference).trim() !== '') {
      const utrCheck = validateUtr(req.body.upiTransactionReference);
      if (!utrCheck.valid) {
        return res.status(400).json({ success: false, message: utrCheck.message });
      }
      normalizedUtr = utrCheck.value;
      const dup = await prisma.foodPayment.findFirst({
        where: {
          upiTransactionReference: normalizedUtr,
          paymentStatus: { in: ['Submitted', 'Verified'] },
        },
        select: { id: true },
      });
      if (dup) {
        return res.status(409).json({
          success: false,
          message: 'This UPI transaction reference (UTR) has already been submitted for another order.',
        });
      }
    }

    const { verifiedItems, subtotal, taxRate, taxAmount, deliveryCharge, totalAmount } =
      await buildAuthoritativeOrderItems(req.body.items);

    const addr = addressCheck.sanitized;
    const now = new Date();
    const initialPaymentStatus = normalizedUtr ? 'Submitted' : 'Pending';
    const created = await prisma.$transaction(async (tx) => {
      const order = await tx.foodOrder.create({
        data: {
          orderReference: generateOrderReference(),
          userProfileId,
          authUserId,
          customerName: `${addr.firstName} ${addr.lastName}`.trim(),
          email: addr.email,
          phone: addr.phone,
          deliveryStreet: addr.street,
          deliveryCity: addr.city,
          deliveryState: addr.state,
          deliveryZipcode: addr.zipcode,
          deliveryCountry: addr.country,
          subtotal: subtotal.toFixed(2),
          taxRate: taxRate.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          discount: '0.00',
          deliveryCharge: deliveryCharge.toFixed(2),
          grandTotal: totalAmount.toFixed(2),
          paymentMethod: 'UPI_QR',
          paymentStatus: initialPaymentStatus,
          orderStatus: 'Pending',
          specialInstructions: String(req.body.specialInstructions || '').trim().slice(0, 500),
          statusHistoryJson: [
            {
              status: 'Pending',
              updatedAt: now.toISOString(),
              updatedBy: authUserId,
              note: normalizedUtr ? `UPI UTR ${normalizedUtr} submitted for verification` : 'Awaiting UTR',
            },
          ],
          idempotencyKey,
          items: { create: verifiedItems },
          payments: {
            create: {
              paymentMethod: 'UPI_QR',
              paymentStatus: initialPaymentStatus,
              amount: totalAmount.toFixed(2),
              upiTransactionReference: normalizedUtr,
              submittedAt: normalizedUtr ? now : null,
            },
          },
        },
        include: ORDER_INCLUDE,
      });

      if (userProfileId) {
        await tx.userProfile.update({ where: { id: userProfileId }, data: { cartJson: {} } });
      }
      return order;
    });

    await dispatchNotification({
      type: 'upi_order_submitted',
      recipient: addr.email,
      subject: `UPI Order Received (${created.orderReference}) — THE UTOPIA RESORT`,
      payload: {
        orderReference: created.orderReference,
        amount: totalAmount,
        paymentMethod: 'UPI_QR',
        paymentStatus: initialPaymentStatus,
      },
    });

    return res.status(201).json({
      success: true,
      prototypeMode: isPrototypeMode(),
      message: isPrototypeMode()
        ? 'Demo UPI QR order submitted successfully. Payment verification is simulated in Prototype Mode.'
        : 'Order submitted. Your UPI payment will be verified by the resort.',
      order: mapOrder(created),
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: 'This UPI transaction reference (UTR) has already been submitted for another order.',
      });
    }
    return next(error);
  }
};

const submitUpiPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });

    const utrCheck = validateUtr(req.body.upiTransactionReference);
    if (!utrCheck.valid) return res.status(400).json({ success: false, message: utrCheck.message });

    const prisma = getPrisma();
    const order = await prisma.foodOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    const authUserId = req.user.authUserId || req.user.id;
    if (order.authUserId !== authUserId) {
      return res.status(403).json({ success: false, message: 'Not authorized to update payment for this order.' });
    }
    if (order.paymentMethod !== 'UPI_QR') {
      return res.status(400).json({ success: false, message: 'This order does not use UPI QR payment.' });
    }
    if (['Cancelled', 'Delivered'].includes(order.orderStatus)) {
      return res.status(400).json({ success: false, message: `Cannot submit UPI payment for a ${order.orderStatus} order.` });
    }
    if (order.paymentStatus === 'Verified') {
      return res.status(409).json({ success: false, message: 'Payment is already verified.' });
    }

    const dup = await prisma.foodPayment.findFirst({
      where: {
        orderId: { not: id },
        upiTransactionReference: utrCheck.value,
        paymentStatus: { in: ['Submitted', 'Verified'] },
      },
      select: { id: true },
    });
    if (dup) {
      return res.status(409).json({
        success: false,
        message: 'This UPI transaction reference (UTR) has already been submitted for another order.',
      });
    }

    const now = new Date();
    const history = Array.isArray(order.statusHistoryJson) ? [...order.statusHistoryJson] : [];
    history.push({
      status: 'UPI Payment Submitted',
      updatedAt: now.toISOString(),
      updatedBy: authUserId,
      note: `UTR ${utrCheck.value} submitted for verification`,
    });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.foodPayment.updateMany({
        where: { orderId: id },
        data: {
          upiTransactionReference: utrCheck.value,
          paymentStatus: 'Submitted',
          submittedAt: now,
          rejectionReason: '',
        },
      });
      return tx.foodOrder.update({
        where: { id },
        data: { paymentStatus: 'Submitted', statusHistoryJson: history },
        include: ORDER_INCLUDE,
      });
    });

    return res.json({
      success: true,
      message: 'UPI transaction reference submitted for resort verification.',
      data: mapOrder(updated),
    });
  } catch (error) {
    return next(error);
  }
};

const listUpiPayments = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const { paymentStatus = 'Submitted', search } = req.query;
    const where = { paymentMethod: 'UPI_QR' };
    if (paymentStatus && paymentStatus !== 'all') {
      const cap = String(paymentStatus).charAt(0).toUpperCase() + String(paymentStatus).slice(1).toLowerCase();
      if (['Pending', 'Submitted', 'Verified', 'Rejected', 'Refunded'].includes(cap)) {
        where.paymentStatus = cap;
      }
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { orderReference: { contains: q, mode: 'insensitive' } },
        { customerName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { payments: { some: { upiTransactionReference: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25, maxLimit: 100 });
    const [orders, total] = await Promise.all([
      prisma.foodOrder.findMany({ where, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.foodOrder.count({ where }),
    ]);

    return res.json({
      success: true,
      data: orders.map(mapOrder),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const verifyUpiPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    const prisma = getPrisma();
    const existing = await prisma.foodOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!existing) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (existing.paymentMethod !== 'UPI_QR') return res.status(400).json({ success: false, message: 'Order is not a UPI QR payment.' });
    if (existing.orderStatus === 'Cancelled') return res.status(400).json({ success: false, message: 'Cannot verify a cancelled order.' });
    if (existing.paymentStatus !== 'Submitted') {
      return res.status(409).json({ success: false, message: `Only Submitted UPI payments can be verified (current: ${existing.paymentStatus}).` });
    }

    const now = new Date();
    const history = Array.isArray(existing.statusHistoryJson) ? [...existing.statusHistoryJson] : [];
    history.push({ status: 'UPI Payment Verified', updatedAt: now.toISOString(), updatedBy: req.user.authUserId || req.user.id });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.foodPayment.updateMany({
        where: { orderId: id },
        data: { paymentStatus: 'Verified', verifiedAt: now, rejectionReason: '' },
      });
      return tx.foodOrder.update({
        where: { id },
        data: { paymentStatus: 'Verified', statusHistoryJson: history },
        include: ORDER_INCLUDE,
      });
    });

    await dispatchNotification({
      type: 'upi_payment_verified',
      recipient: updated.email,
      subject: `UPI Payment Verified (${updated.orderReference}) — THE UTOPIA RESORT`,
      payload: { orderReference: updated.orderReference, amount: toNum(updated.grandTotal) },
    });

    return res.json({ success: true, message: 'UPI payment verified.', data: mapOrder(updated) });
  } catch (error) {
    return next(error);
  }
};

const rejectUpiPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const reason = String(req.body?.reason || '').trim();
    if (!isValidUuid(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    if (reason.length < 3 || reason.length > 300) {
      return res.status(400).json({ success: false, message: 'Please provide a clear rejection reason (3–300 characters).' });
    }

    const prisma = getPrisma();
    const existing = await prisma.foodOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!existing) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (existing.paymentStatus !== 'Submitted') {
      return res.status(409).json({ success: false, message: `Only Submitted UPI payments can be rejected (current: ${existing.paymentStatus}).` });
    }

    const now = new Date();
    const history = Array.isArray(existing.statusHistoryJson) ? [...existing.statusHistoryJson] : [];
    history.push({ status: 'UPI Payment Rejected', updatedAt: now.toISOString(), updatedBy: req.user.authUserId || req.user.id, note: reason });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.foodPayment.updateMany({
        where: { orderId: id },
        data: { paymentStatus: 'Rejected', verifiedAt: now, rejectionReason: reason },
      });
      return tx.foodOrder.update({
        where: { id },
        data: { paymentStatus: 'Rejected', statusHistoryJson: history },
        include: ORDER_INCLUDE,
      });
    });

    await dispatchNotification({
      type: 'upi_payment_rejected',
      recipient: updated.email,
      subject: `UPI Payment Needs Attention (${updated.orderReference}) — THE UTOPIA RESORT`,
      payload: { orderReference: updated.orderReference, reason },
    });

    return res.json({ success: true, message: 'UPI payment rejected.', data: mapOrder(updated) });
  } catch (error) {
    return next(error);
  }
};

const verifyOrder = async (_req, res) => {
  return res.status(400).json({ success: false, message: 'Stripe verification is disabled in Prototype Mode.' });
};

const stripeWebhook = async (req, res) => {
  try {
    await processStripeWebhookEvent(req.body);
    return res.json({ received: true });
  } catch {
    return res.status(500).json({ success: false, message: 'Webhook processing failed.' });
  }
};

const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    const prisma = getPrisma();
    const order = await prisma.foodOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    const authUserId = req.user.authUserId || req.user.id;
    if (order.authUserId !== authUserId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view this order.' });
    }
    return res.json({ success: true, data: mapOrder(order) });
  } catch (error) {
    return next(error);
  }
};

const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    const prisma = getPrisma();
    const order = await prisma.foodOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const authUserId = req.user.authUserId || req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (order.authUserId !== authUserId && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this order.' });
    }
    if (['Cancelled', 'Delivered'].includes(order.orderStatus)) {
      return res.status(400).json({ success: false, message: `Order is already ${order.orderStatus}.` });
    }
    if (!isAdmin && !['Pending', 'Confirmed'].includes(order.orderStatus)) {
      return res.status(400).json({ success: false, message: 'Order can only be cancelled while Pending or Confirmed.' });
    }

    const reason = String(req.body?.reason || 'Cancelled by request').trim().slice(0, 300);
    const now = new Date();
    const history = Array.isArray(order.statusHistoryJson) ? [...order.statusHistoryJson] : [];
    history.push({ status: 'Cancelled', updatedAt: now.toISOString(), updatedBy: authUserId, note: reason });

    const updated = await prisma.foodOrder.update({
      where: { id },
      data: {
        orderStatus: 'Cancelled',
        cancelledAt: now,
        cancellationReason: reason,
        statusHistoryJson: history,
      },
      include: ORDER_INCLUDE,
    });

    await dispatchNotification({
      type: 'order_cancelled',
      recipient: updated.email,
      subject: `Order Cancelled (${updated.orderReference}) — THE UTOPIA RESORT`,
      payload: { orderReference: updated.orderReference, reason },
    });

    return res.json({ success: true, message: 'Order cancelled.', data: mapOrder(updated) });
  } catch (error) {
    return next(error);
  }
};

const userOrders = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const authUserId = req.user.authUserId || req.user.id;
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const where = { authUserId };
    const [orders, total] = await Promise.all([
      prisma.foodOrder.findMany({ where, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.foodOrder.count({ where }),
    ]);
    return res.json({
      success: true,
      data: orders.map(mapOrder),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const buildAdminOrderWhere = (query = {}) => {
  const { status, search, startDate, endDate, paymentMethod, paymentStatus } = query;
  const where = {};
  if (status && status !== 'All' && VALID_ORDER_STATUSES.includes(status)) {
    where.orderStatus = toPrismaOrderStatus(status);
  }
  if (paymentMethod && paymentMethod !== 'All' && ['COD', 'UPI_QR', 'Stripe'].includes(paymentMethod)) {
    where.paymentMethod = paymentMethod;
  }
  if (paymentStatus && paymentStatus !== 'All') {
    const cap = String(paymentStatus).charAt(0).toUpperCase() + String(paymentStatus).slice(1).toLowerCase();
    if (['Pending', 'Submitted', 'Verified', 'Rejected', 'Refunded'].includes(cap)) {
      where.paymentStatus = cap;
    } else if (cap === 'Paid') {
      where.paymentStatus = 'Verified';
    }
  }
  const dateRange = parseDateRangeFilter(startDate, endDate);
  if (dateRange) {
    where.createdAt = {
      ...(dateRange.$gte ? { gte: dateRange.$gte } : {}),
      ...(dateRange.$lte ? { lte: dateRange.$lte } : {}),
    };
  }
  if (search && String(search).trim()) {
    const q = String(search).trim();
    where.OR = [
      { orderReference: { contains: q, mode: 'insensitive' } },
      { customerName: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
      { payments: { some: { upiTransactionReference: { contains: q, mode: 'insensitive' } } } },
    ];
  }
  return where;
};

const listOrders = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const where = buildAdminOrderWhere(req.query);
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const [orders, total] = await Promise.all([
      prisma.foodOrder.findMany({ where, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.foodOrder.count({ where }),
    ]);
    return res.json({
      success: true,
      data: orders.map(mapOrder),
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    return next(error);
  }
};

const exportOrdersCsv = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const where = buildAdminOrderWhere(req.query);
    const rows = await prisma.foodOrder.findMany({ where, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, take: 5000 });
    const mapped = rows.map(mapOrder);
    const csv = toCsv(mapped, [
      { key: 'orderReference', header: 'Order Reference' },
      { key: 'customer', header: 'Customer', format: (r) => `${r.address?.firstName || ''} ${r.address?.lastName || ''}`.trim() },
      { key: 'email', header: 'Email', format: (r) => r.address?.email || '' },
      { key: 'phone', header: 'Phone', format: (r) => r.address?.phone || '' },
      { key: 'items', header: 'Items', format: (r) => (r.items || []).map((i) => `${i.name} x${i.quantity}`).join('; ') },
      { key: 'subtotal', header: 'Subtotal (INR)' },
      { key: 'taxAmount', header: 'Tax (INR)' },
      { key: 'discount', header: 'Discount (INR)' },
      { key: 'deliveryCharge', header: 'Delivery (INR)' },
      { key: 'amount', header: 'Grand Total (INR)' },
      { key: 'paymentMethod', header: 'Payment Method' },
      { key: 'paymentStatus', header: 'Payment Status' },
      { key: 'upiTransactionReference', header: 'UTR' },
      { key: 'status', header: 'Order Status' },
      { key: 'adminNotes', header: 'Admin Notes' },
      { key: 'date', header: 'Order Date', format: (r) => (r.date ? new Date(r.date).toISOString() : '') },
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="utopia-food-orders.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
};

const addOrderNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const note = String(req.body?.note || req.body?.adminNotes || '').trim().slice(0, 600);
    if (!isValidUuid(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });
    if (!note) return res.status(400).json({ success: false, message: 'Internal note text is required.' });

    const prisma = getPrisma();
    const existing = await prisma.foodOrder.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: 'Order not found.' });

    const history = Array.isArray(existing.statusHistoryJson) ? [...existing.statusHistoryJson] : [];
    history.push({ status: 'Internal Note', updatedAt: new Date().toISOString(), updatedBy: req.user.authUserId || req.user.id, note });

    const updated = await prisma.foodOrder.update({
      where: { id },
      data: { adminNotes: note, statusHistoryJson: history },
      include: ORDER_INCLUDE,
    });
    return res.json({ success: true, message: 'Internal note saved.', data: mapOrder(updated) });
  } catch (error) {
    return next(error);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const orderId = req.body.orderId || req.params.id;
    const { status, note } = req.body;
    if (!orderId || !isValidUuid(orderId)) return res.status(400).json({ success: false, message: 'Valid orderId is required.' });
    if (!VALID_ORDER_STATUSES.includes(status)) return res.status(400).json({ success: false, message: 'Invalid order status.' });

    const prisma = getPrisma();
    const existing = await prisma.foodOrder.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
    if (!existing) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (!isStatusTransitionAllowed(existing.orderStatus, status)) {
      return res.status(400).json({ success: false, message: `Cannot transition order from "${existing.orderStatus}" to "${status}".` });
    }

    const nextEnum = toPrismaOrderStatus(status);
    const now = new Date();
    const history = Array.isArray(existing.statusHistoryJson) ? [...existing.statusHistoryJson] : [];
    history.push({ status, updatedAt: now.toISOString(), updatedBy: req.user.authUserId || req.user.id, note: note ? String(note).trim().slice(0, 200) : '' });

    const markCodPaid = nextEnum === 'Delivered' && existing.paymentMethod === 'COD';
    const updated = await prisma.$transaction(async (tx) => {
      if (markCodPaid) {
        await tx.foodPayment.updateMany({ where: { orderId }, data: { paymentStatus: 'Verified', verifiedAt: now } });
      }
      return tx.foodOrder.update({
        where: { id: orderId },
        data: {
          orderStatus: nextEnum,
          ...(markCodPaid ? { paymentStatus: 'Verified' } : {}),
          ...(nextEnum === 'Cancelled' ? { cancelledAt: now } : {}),
          statusHistoryJson: history,
        },
        include: ORDER_INCLUDE,
      });
    });

    if (['OutForDelivery', 'Delivered', 'Cancelled'].includes(nextEnum)) {
      await dispatchNotification({
        type: 'order_status_update',
        recipient: updated.email,
        subject: `Order ${status} (${updated.orderReference}) — THE UTOPIA RESORT`,
        payload: { orderReference: updated.orderReference, status },
      });
    }

    return res.json({ success: true, message: 'Status Updated', data: mapOrder(updated) });
  } catch (error) {
    return next(error);
  }
};

const getOrderAnalytics = async (req, res, next) => {
  try {
    const prisma = getPrisma();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const dateRange = parseDateRangeFilter(req.query?.startDate, req.query?.endDate);
    const where = dateRange
      ? {
          createdAt: {
            ...(dateRange.$gte ? { gte: dateRange.$gte } : {}),
            ...(dateRange.$lte ? { lte: dateRange.$lte } : {}),
          },
        }
      : {};

    const [orders, recent] = await Promise.all([
      prisma.foodOrder.findMany({ where, include: { items: true } }),
      prisma.foodOrder.findMany({ where, include: ORDER_INCLUDE, orderBy: { createdAt: 'desc' }, take: 6 }),
    ]);

    let totalSales = 0;
    let codCollectedRevenue = 0;
    let codPendingRevenue = 0;
    let verifiedUpiSales = 0;
    let pendingUpiSales = 0;
    let rejectedUpiSales = 0;
    let paidStripeSales = 0;
    let todaysOrders = 0;
    let pendingOrders = 0;
    let preparingOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    const itemCounts = new Map();

    for (const o of orders) {
      const amount = toNum(o.grandTotal);
      if (o.createdAt >= startOfToday) todaysOrders += 1;
      if (o.orderStatus === 'Cancelled') {
        cancelledOrders += 1;
        continue;
      }
      totalSales += amount;
      if (o.orderStatus === 'Delivered') completedOrders += 1;
      else if (['Preparing', 'Ready'].includes(o.orderStatus)) {
        preparingOrders += 1;
        pendingOrders += 1;
      } else {
        pendingOrders += 1;
      }

      if (o.paymentMethod === 'UPI_QR') {
        if (o.paymentStatus === 'Verified') verifiedUpiSales += amount;
        else if (['Pending', 'Submitted'].includes(o.paymentStatus)) pendingUpiSales += amount;
        else if (o.paymentStatus === 'Rejected') rejectedUpiSales += amount;
      } else if (o.paymentMethod === 'Stripe') {
        if (o.paymentStatus === 'Verified') paidStripeSales += amount;
      } else {
        if (o.paymentStatus === 'Verified') codCollectedRevenue += amount;
        else codPendingRevenue += amount;
      }

      for (const it of o.items || []) {
        const prev = itemCounts.get(it.itemName) || { name: it.itemName, quantity: 0, revenue: 0 };
        prev.quantity += it.quantity;
        prev.revenue += toNum(it.lineTotal);
        itemCounts.set(it.itemName, prev);
      }
    }

    const totalCollectedRevenue = Number((codCollectedRevenue + verifiedUpiSales + paidStripeSales).toFixed(2));
    const popularItems = Array.from(itemCounts.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5);

    return res.json({
      success: true,
      data: {
        totalOrders: orders.length,
        todaysOrders,
        pendingOrders,
        preparingOrders,
        completedOrders,
        cancelledOrders,
        totalSales: Number(totalSales.toFixed(2)),
        paidRevenue: totalCollectedRevenue,
        totalCollectedRevenue,
        codSales: Number((codCollectedRevenue + codPendingRevenue).toFixed(2)),
        codCollectedRevenue: Number(codCollectedRevenue.toFixed(2)),
        codPendingRevenue: Number(codPendingRevenue.toFixed(2)),
        verifiedUpiSales: Number(verifiedUpiSales.toFixed(2)),
        verifiedUpiRevenue: Number(verifiedUpiSales.toFixed(2)),
        pendingUpiSales: Number(pendingUpiSales.toFixed(2)),
        pendingUpiPayments: Number(pendingUpiSales.toFixed(2)),
        rejectedUpiSales: Number(rejectedUpiSales.toFixed(2)),
        recentOrders: recent.map(mapOrder),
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
  placeOrderUpi,
  submitUpiPayment,
  listUpiPayments,
  verifyUpiPayment,
  rejectUpiPayment,
  verifyOrder,
  stripeWebhook,
  getOrderById,
  cancelOrder,
  userOrders,
  listOrders,
  exportOrdersCsv,
  addOrderNote,
  updateStatus,
  getOrderAnalytics,
};
