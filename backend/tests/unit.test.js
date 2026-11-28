import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  createAccessToken,
  hashPassword,
  hashToken,
  issueRefreshToken,
  validatePasswordStrength,
  verifyPassword,
} from '../services/authService.js';
import {
  buildAuthoritativeOrderItems,
  isStatusTransitionAllowed,
  processStripeWebhookEvent,
  validateDeliveryAddress,
} from '../services/orderService.js';
import { sanitizeValue } from '../middleware/sanitize.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  computeNights,
  getTodayIsoDate,
  isPastIsoDate,
  isSafeImageUrl,
  isValidIsoDate,
  parseDateRangeFilter,
} from '../utils/validators.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import { seedPrototypeDataset } from '../scripts/seedPrototypeDemo.js';

let mongoServer;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'unit-test-secret-key-2026-utopia';
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.TAX_RATE_PERCENT = '0';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}, 60000);

beforeEach(async () => {
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.TAX_RATE_PERCENT = '0';
  await Promise.all([foodModel.deleteMany({}), orderModel.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Unit: Utilities & Security Sanitization', () => {
  it('strips MongoDB operator keys and prototype pollution keys recursively', () => {
    const dirty = {
      email: { $ne: '' },
      nested: { 'price.amount': 1, safe: 'ok', __proto__: { polluted: true } },
      items: [{ $gt: 0, id: '123' }],
    };
    const clean = sanitizeValue(dirty);
    expect(clean.email).toEqual({});
    expect(clean.nested).toEqual({ safe: 'ok' });
    expect(clean.items).toEqual([{ id: '123' }]);
  });

  it('validates ISO dates, nights calculation, and safe image URLs', () => {
    const today = getTodayIsoDate();
    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isPastIsoDate('2020-01-01')).toBe(true);
    expect(isPastIsoDate(today)).toBe(false);
    expect(computeNights('2026-12-10', '2026-12-13')).toBe(3);
    expect(computeNights('2026-12-10', '2026-12-10')).toBe(0);

    expect(isSafeImageUrl('/assets/rooms/suite-room.jpg')).toBe(true);
    expect(isSafeImageUrl('https://theutopiaresort.com/img.webp')).toBe(true);
    expect(isSafeImageUrl('1726292691839food_2.png')).toBe(true);
    expect(isSafeImageUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeImageUrl('data:text/html,<script>')).toBe(false);
  });

  it('parses pagination and date range filters accurately', () => {
    const p = parsePagination({ page: '2', limit: '15' }, { defaultLimit: 20, maxLimit: 50 });
    expect(p).toEqual({ page: 2, limit: 15, skip: 15 });
    expect(buildPaginationMeta({ page: 2, limit: 15, total: 35 })).toEqual({
      page: 2,
      limit: 15,
      total: 35,
      totalPages: 3,
    });

    const capped = parsePagination({ page: '-5', limit: '999' }, { defaultLimit: 20, maxLimit: 50 });
    expect(capped).toEqual({ page: 1, limit: 50, skip: 0 });

    const range = parseDateRangeFilter('2026-11-01', '2026-11-30');
    expect(range.$gte).toBeInstanceOf(Date);
    expect(range.$lte).toBeInstanceOf(Date);
  });
});

describe('Unit: Auth Service', () => {
  it('hashes and verifies passwords and enforces strength rules', async () => {
    expect(validatePasswordStrength('short')).toMatch(/at least 8/i);
    expect(validatePasswordStrength('ValidPass123!')).toBeNull();

    const hash = await hashPassword('ValidPass123!');
    expect(hash).not.toBe('ValidPass123!');
    expect(await verifyPassword('ValidPass123!', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123!', hash)).toBe(false);
  });

  it('issues JWTs with unique jti and caps stored refresh tokens to 5', () => {
    const fakeUser = { _id: new mongoose.Types.ObjectId(), role: 'customer', tokenVersion: 2, refreshTokens: [] };
    const t1 = createAccessToken(fakeUser);
    const t2 = createAccessToken(fakeUser);
    expect(t1).not.toBe(t2);

    const issued = [];
    for (let i = 0; i < 7; i += 1) {
      issued.push(issueRefreshToken(fakeUser));
    }
    expect(fakeUser.refreshTokens.length).toBe(5);
    expect(fakeUser.refreshTokens[4].tokenHash).toBe(hashToken(issued[6]));
  });
});

describe('Unit: Order Service & Stripe Webhook Fixtures', () => {
  it('validates delivery address and order status transitions', () => {
    expect(validateDeliveryAddress(null).valid).toBe(false);
    expect(
      validateDeliveryAddress({
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: 'bad-email',
        street: 'Main Rd',
        city: 'Sanchi',
        state: 'MP',
        zipcode: '464661',
        phone: '+919876543210',
      }).valid
    ).toBe(false);

    expect(isStatusTransitionAllowed('Food Processing', 'Out for delivery')).toBe(true);
    expect(isStatusTransitionAllowed('Delivered', 'Food Processing')).toBe(false);
    expect(isStatusTransitionAllowed('Cancelled', 'Delivered')).toBe(false);
  });

  it('computes authoritative prices, merges duplicate items, and applies configurable GST', async () => {
    const food = await foodModel.create({
      name: 'Dal Makhani',
      description: 'Slow cooked black lentils.',
      price: 250,
      category: 'Main Course',
      image: 'dal.png',
      isVegetarian: true,
      available: true,
    });

    process.env.TAX_RATE_PERCENT = '5';
    const result = await buildAuthoritativeOrderItems([
      { _id: food._id.toString(), quantity: 1, price: 1 },
      { _id: food._id.toString(), quantity: 1, price: 1 },
    ]);

    expect(result.subtotal).toBe(500);
    expect(result.taxRate).toBe(5);
    expect(result.taxAmount).toBe(25);
    expect(result.deliveryCharge).toBe(50);
    expect(result.totalAmount).toBe(575);
    expect(result.verifiedItems[0].lineTotal).toBe(500);
    expect(result.verifiedItems[0].isVegetarian).toBe(true);
  });

  it('processes Stripe webhook fixtures idempotently for completed and expired sessions', async () => {
    const order = await orderModel.create({
      userId: new mongoose.Types.ObjectId().toString(),
      items: [{ name: 'Paneer Tikka', price: 300, quantity: 1 }],
      subtotal: 300,
      deliveryCharge: 50,
      amount: 350,
      address: { firstName: 'Test', email: 'test@example.com' },
      paymentMethod: 'Stripe',
      payment: false,
      paymentStatus: 'pending',
    });

    const completedFixture = {
      id: 'evt_test_completed_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_12345',
          payment_status: 'paid',
          client_reference_id: order._id.toString(),
        },
      },
    };

    const first = await processStripeWebhookEvent(completedFixture);
    expect(first.handled).toBe(true);
    expect(first.updated).toBe(true);

    // Replay same webhook: must be idempotent (updated: false)
    const replay = await processStripeWebhookEvent(completedFixture);
    expect(replay.handled).toBe(true);
    expect(replay.updated).toBe(false);

    const paidOrder = await orderModel.findById(order._id);
    expect(paidOrder.payment).toBe(true);
    expect(paidOrder.paymentStatus).toBe('paid');

    // Expired fixture on unpaid order marks it failed & cancelled
    const unpaidOrder = await orderModel.create({
      userId: new mongoose.Types.ObjectId().toString(),
      items: [{ name: 'Naan', price: 60, quantity: 2 }],
      subtotal: 120,
      deliveryCharge: 50,
      amount: 170,
      address: { firstName: 'Test', email: 'test@example.com' },
      paymentMethod: 'Stripe',
      payment: false,
      paymentStatus: 'pending',
    });

    const expiredFixture = {
      id: 'evt_test_expired_1',
      type: 'checkout.session.expired',
      data: { object: { id: 'cs_test_exp', client_reference_id: unpaidOrder._id.toString() } },
    };
    await processStripeWebhookEvent(expiredFixture);
    const expiredDoc = await orderModel.findById(unpaidOrder._id);
    expect(expiredDoc.paymentStatus).toBe('failed');
    expect(expiredDoc.status).toBe('Cancelled');
  });

  it('seeds synthetic prototype demo data idempotently and refuses to run when PROTOTYPE_MODE=false', async () => {
    delete process.env.PROTOTYPE_MODE; // Default must be prototype mode = true
    const run1 = await seedPrototypeDataset();
    expect(run1.foods).toBe(10);
    expect(run1.orders).toBe(4);
    expect(run1.reservations).toBe(3);
    expect(run1.stayInquiries).toBe(3);
    expect(run1.eventInquiries).toBe(2);
    expect(run1.contacts).toBe(2);

    // Running twice must create zero duplicate records
    const run2 = await seedPrototypeDataset();
    expect(run2).toEqual(run1);

    // Must refuse when PROTOTYPE_MODE=false
    process.env.PROTOTYPE_MODE = 'false';
    await expect(seedPrototypeDataset()).rejects.toThrow(/PROTOTYPE_MODE=false/i);
    delete process.env.PROTOTYPE_MODE;
  });
});
