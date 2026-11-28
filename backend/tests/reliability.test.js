import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import { hashToken } from '../services/authService.js';
import { dispatchNotification, escapeHtml } from '../services/notificationService.js';
import { isValidImageMagicBytes } from '../middleware/upload.js';
import { processStripeWebhookEvent } from '../services/orderService.js';

let mongoServer;
let app;
let adminToken;
let customerAToken;
let customerARefresh;
let customerBToken;
let sampleFood;

const validAddress = {
  firstName: 'Aarav',
  lastName: 'Guest',
  email: 'customera@example.com',
  street: 'Suite 104, Utopia Resort',
  city: 'Sanchi',
  state: 'Madhya Pradesh',
  zipcode: '464661',
  country: 'India',
  phone: '+918982249102',
};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'reliability-test-secret-key-2026';
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.TAX_RATE_PERCENT = '0';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    userModel.syncIndexes(),
    orderModel.syncIndexes(),
    reservationModel.syncIndexes(),
    stayInquiryModel.syncIndexes(),
  ]);
  app = createApp();
}, 60000);

beforeEach(async () => {
  await Promise.all([
    userModel.deleteMany({}),
    foodModel.deleteMany({}),
    orderModel.deleteMany({}),
    reservationModel.deleteMany({}),
    stayInquiryModel.deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash('AdminPass123!', 10);
  await userModel.create({
    name: 'Resort Admin',
    email: 'admin@theutopiaresort.com',
    password: adminPass,
    role: 'admin',
  });

  const adminLogin = await request(app)
    .post('/api/user/admin/login')
    .send({ email: 'admin@theutopiaresort.com', password: 'AdminPass123!' });
  adminToken = adminLogin.body.token;

  const regA = await request(app).post('/api/user/register').send({
    name: 'Customer A',
    email: 'customera@example.com',
    password: 'PasswordA123!',
  });
  customerAToken = regA.body.token;
  customerARefresh = regA.body.refreshToken;

  const regB = await request(app).post('/api/user/register').send({
    name: 'Customer B',
    email: 'customerb@example.com',
    password: 'PasswordB123!',
  });
  customerBToken = regB.body.token;

  sampleFood = await foodModel.create({
    name: 'Shahi Paneer',
    description: 'Creamy royal cottage cheese curry.',
    price: 360,
    category: 'Main Course',
    image: 'shahi.png',
    available: true,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Reliability: Concurrency & Atomicity', () => {
  it('allows strictly 1 active reservation under 5 simultaneous identical requests, without blocking other guests', async () => {
    const payload = {
      name: 'Customer A',
      phone: '+919876543210',
      email: 'customera@example.com',
      date: '2027-05-10',
      time: '08:00 PM',
      guests: 4,
    };

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post('/api/reservations').send(payload))
    );

    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);
    expect(created.length).toBe(1);
    expect(conflicts.length).toBe(4);
    expect(await reservationModel.countDocuments({})).toBe(1);

    // Different guest CAN book the same date/time
    const otherGuest = await request(app)
      .post('/api/reservations')
      .send({ ...payload, name: 'Customer B', email: 'customerb@example.com' });
    expect(otherGuest.status).toBe(201);
    expect(await reservationModel.countDocuments({})).toBe(2);
  });

  it('prevents duplicate pending stay inquiries under simultaneous requests', async () => {
    const payload = {
      guestName: 'Customer A',
      email: 'customera@example.com',
      phone: '+919876543210',
      roomCategory: 'Suite Room',
      checkIn: '2027-06-01',
      checkOut: '2027-06-04',
      adults: 2,
    };

    const responses = await Promise.all(
      Array.from({ length: 4 }, () => request(app).post('/api/accommodation/inquiries').send(payload))
    );

    expect(responses.filter((r) => r.status === 201).length).toBe(1);
    expect(responses.filter((r) => r.status === 409).length).toBe(3);
    expect(await stayInquiryModel.countDocuments({})).toBe(1);
  });

  it('handles simultaneous duplicate COD orders with identical idempotencyKey cleanly without duplicate rows', async () => {
    const orderPayload = {
      address: validAddress,
      items: [{ _id: sampleFood._id.toString(), quantity: 2 }],
      idempotencyKey: 'concurrent-idem-key-001',
    };

    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .post('/api/order/placecod')
          .set('Authorization', `Bearer ${customerAToken}`)
          .send(orderPayload)
      )
    );

    expect(responses.every((r) => r.status === 200 || r.status === 201)).toBe(true);
    expect(await orderModel.countDocuments({})).toBe(1);
  });

  it('allows strictly 1 success under 4 concurrent refresh-token rotation attempts', async () => {
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app).post('/api/user/refresh').send({ refreshToken: customerARefresh })
      )
    );

    expect(responses.filter((r) => r.status === 200).length).toBe(1);
    expect(responses.filter((r) => r.status === 401).length).toBe(3);
  });

  it('maintains consistent order state under concurrent admin dispatch vs customer cancellation', async () => {
    const placed = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 1 }],
      });
    const orderId = placed.body.order._id;

    const [dispatchRes, cancelRes] = await Promise.all([
      request(app)
        .patch(`/api/order/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'Out for delivery' }),
      request(app)
        .post(`/api/order/${orderId}/cancel`)
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({ reason: 'Changed mind' }),
    ]);

    const finalOrder = await orderModel.findById(orderId);
    expect(['Out for delivery', 'Cancelled']).toContain(finalOrder.status);
    // Both cannot simultaneously win with inconsistent states
    const statuses = [dispatchRes.status, cancelRes.status];
    expect(statuses).toContain(200);
    if (finalOrder.status === 'Out for delivery') {
      expect([400, 409]).toContain(cancelRes.status);
    } else {
      expect([400, 409]).toContain(dispatchRes.status);
    }
  });
});

describe('Reliability: Token Expiration, Isolation & Upload Magic Bytes', () => {
  it('rejects expired JWT, expired password reset token, and expired email verification token', async () => {
    const expiredJwt = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const meRes = await request(app)
      .get('/api/user/me')
      .set('Authorization', `Bearer ${expiredJwt}`);
    expect(meRes.status).toBe(401);

    await userModel.updateOne(
      { email: 'customera@example.com' },
      {
        passwordResetTokenHash: hashToken('expired-reset'),
        passwordResetExpires: new Date(Date.now() - 5000),
        emailVerificationTokenHash: hashToken('expired-verify'),
        emailVerificationExpires: new Date(Date.now() - 5000),
      }
    );

    const resetRes = await request(app)
      .post('/api/user/reset-password')
      .send({ token: 'expired-reset', password: 'NewPassword123!' });
    expect(resetRes.status).toBe(400);

    const verifyRes = await request(app)
      .post('/api/user/verify-email')
      .send({ token: 'expired-verify' });
    expect(verifyRes.status).toBe(400);
  });

  it('prevents Customer B from accessing or cancelling Customer A orders and reservations', async () => {
    const orderRes = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ address: validAddress, items: [{ _id: sampleFood._id.toString(), quantity: 1 }] });
    const orderId = orderRes.body.order._id;

    const resvRes = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        name: 'Customer A',
        phone: '+919876543210',
        email: 'customera@example.com',
        date: '2027-07-01',
        time: '07:00 PM',
        guests: 2,
      });
    const resvId = resvRes.body.data._id;

    expect(
      (await request(app).get(`/api/order/${orderId}`).set('Authorization', `Bearer ${customerBToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).post(`/api/order/${orderId}/cancel`).set('Authorization', `Bearer ${customerBToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).patch(`/api/reservations/${resvId}/cancel`).set('Authorization', `Bearer ${customerBToken}`)).status
    ).toBe(403);

    const bHistory = await request(app)
      .get('/api/user/history')
      .set('Authorization', `Bearer ${customerBToken}`);
    expect(bHistory.body.data.orders.length).toBe(0);
    expect(bHistory.body.data.reservations.length).toBe(0);
  });

  it('blocks spoofed non-image uploads via magic-byte verification and allows valid PNGs', async () => {
    const fakeJpeg = Buffer.from('<script>alert("xss")</script> not an image');
    expect(isValidImageMagicBytes(fakeJpeg)).toBe(false);

    const badUpload = await request(app)
      .post('/api/food/add')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Spoofed Dish')
      .field('description', 'Should be rejected')
      .field('category', 'Starters')
      .field('price', '200')
      .attach('image', fakeJpeg, { filename: 'evil.jpg', contentType: 'image/jpeg' });
    expect(badUpload.status).toBe(400);

    // Valid PNG magic bytes header + minimal padding
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    expect(isValidImageMagicBytes(validPng)).toBe(true);

    const goodUpload = await request(app)
      .post('/api/food/add')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Valid PNG Dish')
      .field('description', 'Legitimate dish upload')
      .field('category', 'Starters')
      .field('price', '250')
      .attach('image', validPng, { filename: 'valid.png', contentType: 'image/png' });
    expect(goodUpload.status).toBe(201);

    // Clean up uploaded test file via delete endpoint
    await request(app)
      .delete(`/api/menu/${goodUpload.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
  });
});

describe('Reliability: Notification Retries, Invalid Recipients & Webhook Deduplication', () => {
  it('skips invalid recipients, retries transient SMTP errors, and never throws on permanent SMTP failure', async () => {
    const invalidRes = await dispatchNotification({
      type: 'test',
      recipient: 'not-an-email',
      subject: 'Test',
    });
    expect(invalidRes.skipped).toBe(true);
    expect(invalidRes.reason).toBe('invalid_recipient');

    // Transient failure then success on retry
    let callCount = 0;
    const flakyTransporter = {
      sendMail: vi.fn(async () => {
        callCount += 1;
        if (callCount === 1) throw new Error('ETIMEDOUT');
        return { messageId: 'ok-1' };
      }),
    };
    const retryRes = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'customera@example.com',
      subject: 'Order Confirmed',
      transporterOverride: flakyTransporter,
    });
    expect(retryRes.delivered).toBe(true);
    expect(retryRes.attempts).toBe(2);

    // Permanent failure must not throw
    const brokenTransporter = {
      sendMail: vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }),
    };
    const failRes = await dispatchNotification({
      type: 'order_confirmation',
      recipient: 'customera@example.com',
      subject: 'Order Confirmed',
      transporterOverride: brokenTransporter,
    });
    expect(failRes.delivered).toBe(false);
    expect(failRes.error).toBe('ECONNREFUSED');
  });

  it('processes concurrent duplicate Stripe webhooks idempotently with a single state transition', async () => {
    const order = await orderModel.create({
      userId: new mongoose.Types.ObjectId().toString(),
      items: [{ name: 'Shahi Paneer', price: 360, quantity: 1 }],
      subtotal: 360,
      deliveryCharge: 50,
      amount: 410,
      address: validAddress,
      paymentMethod: 'Stripe',
      payment: false,
      paymentStatus: 'pending',
    });

    const fixture = {
      id: 'evt_concurrent_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_concurrent',
          payment_status: 'paid',
          client_reference_id: order._id.toString(),
        },
      },
    };

    const results = await Promise.all([
      processStripeWebhookEvent(fixture),
      processStripeWebhookEvent(fixture),
      processStripeWebhookEvent(fixture),
    ]);

    // Strictly ONE concurrent webhook wins the atomic paymentStatus: { $ne: 'paid' } update
    expect(results.filter((r) => r.updated === true).length).toBe(1);
    const saved = await orderModel.findById(order._id);
    expect(saved.payment).toBe(true);
    expect(saved.paymentStatus).toBe('paid');
  });

  it('rejects Stripe webhooks with mismatched amount or currency and escapes HTML in emails', async () => {
    const order = await orderModel.create({
      userId: new mongoose.Types.ObjectId().toString(),
      items: [{ name: 'Shahi Paneer', price: 360, quantity: 1 }],
      subtotal: 360,
      deliveryCharge: 50,
      amount: 410,
      address: validAddress,
      paymentMethod: 'Stripe',
      payment: false,
      paymentStatus: 'pending',
    });

    const wrongAmount = await processStripeWebhookEvent({
      id: 'evt_bad_amt',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_bad_amt',
          payment_status: 'paid',
          currency: 'inr',
          amount_total: 100, // 1 INR instead of 410 INR (41000 paise)
          client_reference_id: order._id.toString(),
        },
      },
    });
    expect(wrongAmount.handled).toBe(false);
    expect(wrongAmount.reason).toBe('Amount mismatch');

    const wrongCurrency = await processStripeWebhookEvent({
      id: 'evt_bad_cur',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_bad_cur',
          payment_status: 'paid',
          currency: 'usd',
          amount_total: 41000,
          client_reference_id: order._id.toString(),
        },
      },
    });
    expect(wrongCurrency.handled).toBe(false);
    expect(wrongCurrency.reason).toBe('Currency mismatch');

    const untouched = await orderModel.findById(order._id);
    expect(untouched.payment).toBe(false);

    // Email HTML escaping neutralizes XSS
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });

  it('preserves both items when adding two different dishes to cart concurrently', async () => {
    const secondFood = await foodModel.create({
      name: 'Butter Naan',
      description: 'Tandoor baked flatbread.',
      price: 75,
      category: 'Breads',
      image: 'naan.png',
      available: true,
    });

    await Promise.all([
      request(app)
        .post('/api/cart/add')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({ itemId: sampleFood._id.toString() }),
      request(app)
        .post('/api/cart/add')
        .set('Authorization', `Bearer ${customerAToken}`)
        .send({ itemId: secondFood._id.toString() }),
    ]);

    const cartRes = await request(app)
      .post('/api/cart/get')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({});
    expect(cartRes.body.cartData[sampleFood._id.toString()]).toBe(1);
    expect(cartRes.body.cartData[secondFood._id.toString()]).toBe(1);
  });
});
