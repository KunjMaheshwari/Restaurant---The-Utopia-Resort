import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';

let mongoServer;
let app;
let adminToken;
let customerToken;
let otherCustomerToken;
let sampleFood;

const validAddress = {
  firstName: 'Aarav',
  lastName: 'Demo',
  email: 'aarav.upi@example.com',
  street: 'Suite 202, Demo Wing',
  city: 'Sanchi Region (Demo)',
  state: 'Madhya Pradesh',
  zipcode: '000000',
  country: 'India',
  phone: '+91 00000 00001',
};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  delete process.env.PROTOTYPE_MODE; // Must default to prototype mode = true
  process.env.JWT_SECRET = 'upi-qr-test-secret-key-2026';
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.TAX_RATE_PERCENT = '0';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([userModel.syncIndexes(), orderModel.syncIndexes()]);
  app = createApp();
}, 60000);

beforeEach(async () => {
  await Promise.all([
    userModel.deleteMany({}),
    foodModel.deleteMany({}),
    orderModel.deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash('AdminPass123!', 10);
  await userModel.create({
    name: 'Demo Admin',
    email: 'admin@theutopiaresort.example.com',
    password: adminPass,
    role: 'admin',
  });

  const adminLogin = await request(app)
    .post('/api/user/admin/login')
    .send({ email: 'admin@theutopiaresort.example.com', password: 'AdminPass123!' });
  adminToken = adminLogin.body.token;

  const reg1 = await request(app).post('/api/user/register').send({
    name: 'Aarav Demo',
    email: 'aarav.upi@example.com',
    password: 'CustomerPass123!',
  });
  customerToken = reg1.body.token;

  const reg2 = await request(app).post('/api/user/register').send({
    name: 'Other Demo',
    email: 'other.upi@example.com',
    password: 'OtherPass123!',
  });
  otherCustomerToken = reg2.body.token;

  sampleFood = await foodModel.create({
    name: 'Paneer Tikka Masala',
    description: 'Pure vegetarian signature dish.',
    price: 320,
    category: 'Pure Veg',
    image: '/assets/food/pure-veg-dish-1.webp',
    available: true,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Direct UPI QR Payment & Manual Admin Verification', () => {
  it('exposes prototype payment mode config with UPI QR + COD and no live gateway', async () => {
    const res = await request(app).get('/api/config/mode');
    expect(res.status).toBe(200);
    expect(res.body.data.prototypeMode).toBe(true);
    expect(res.body.data.payment.supportedMethods).toEqual(['COD', 'UPI_QR']);
    expect(res.body.data.payment.allowLiveStripe).toBe(false);
    expect(res.body.data.payment.realUpiCollectionEnabled).toBe(false);
    expect(res.body.data.payment.upiDeepLinkEnabled).toBe(false);
  });

  it('places a UPI QR order with valid UTR, never auto-marks paid, and rejects invalid/duplicate UTRs', async () => {
    // Invalid UTR rejected
    const badUtr = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 2 }],
        upiTransactionReference: '12345',
      });
    expect(badUtr.status).toBe(400);

    // Valid 12-digit UTR creates order in submitted status (payment: false!)
    const okRes = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 2, price: 1 }],
        upiTransactionReference: '412345678901',
        idempotencyKey: 'upi-idem-1',
      });
    expect(okRes.status).toBe(201);
    expect(okRes.body.order.paymentMethod).toBe('UPI_QR');
    expect(okRes.body.order.paymentStatus).toBe('submitted');
    expect(okRes.body.order.payment).toBe(false);
    expect(okRes.body.order.amount).toBe(690);
    expect(okRes.body.order.upiTransactionReference).toBe('412345678901');

    // Duplicate UTR on another order is rejected with 409
    const dupUtr = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .send({
        address: { ...validAddress, email: 'other.upi@example.com' },
        items: [{ _id: sampleFood._id.toString(), quantity: 1 }],
        upiTransactionReference: '412345678901',
      });
    expect(dupUtr.status).toBe(409);

    // Duplicate submission on same order while already submitted -> 409
    const dupSubmit = await request(app)
      .post(`/api/order/${okRes.body.order._id}/upi-payment`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ upiTransactionReference: '499999999999' });
    expect(dupSubmit.status).toBe(409);
  });

  it('blocks customers from verifying/rejecting payments and lets admin verify atomically', async () => {
    const placed = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 1 }],
        upiTransactionReference: '422345678902',
      });
    const orderId = placed.body.order._id;

    // Customer cannot view pending UPI queue or verify/reject
    expect(
      (await request(app).get('/api/order/upi/pending').set('Authorization', `Bearer ${customerToken}`)).status
    ).toBe(403);
    expect(
      (await request(app).patch(`/api/order/${orderId}/upi/verify`).set('Authorization', `Bearer ${customerToken}`)).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/order/${orderId}/upi/reject`)
          .set('Authorization', `Bearer ${customerToken}`)
          .send({ reason: 'Unauthorized attempt' })
      ).status
    ).toBe(403);

    // Admin lists pending UPI payments
    const pendingList = await request(app)
      .get('/api/order/upi/pending')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pendingList.status).toBe(200);
    expect(pendingList.body.data.length).toBe(1);
    expect(pendingList.body.data[0].upiTransactionReference).toBe('422345678902');

    // Concurrent admin verify -> strictly 1 succeeds (200), second returns 409
    const [v1, v2] = await Promise.all([
      request(app).patch(`/api/order/${orderId}/upi/verify`).set('Authorization', `Bearer ${adminToken}`),
      request(app).patch(`/api/order/${orderId}/upi/verify`).set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect([v1.status, v2.status].sort()).toEqual([200, 409]);

    const verifiedOrder = await orderModel.findById(orderId);
    expect(verifiedOrder.payment).toBe(true);
    expect(verifiedOrder.paymentStatus).toBe('verified');
    expect(verifiedOrder.paymentVerifiedByEmail).toBe('admin@theutopiaresort.example.com');
    expect(verifiedOrder.paymentVerifiedAt).toBeTruthy();
  });

  it('supports admin rejection with reason and customer resubmitting corrected UTR without duplicate order', async () => {
    const placed = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 1 }],
        upiTransactionReference: '433345678903',
      });
    const orderId = placed.body.order._id;

    // Missing reason -> 400
    const badReject = await request(app)
      .patch(`/api/order/${orderId}/upi/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: '' });
    expect(badReject.status).toBe(400);

    // Valid rejection
    const rejectRes = await request(app)
      .patch(`/api/order/${orderId}/upi/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'UTR not found in bank statement' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.paymentStatus).toBe('rejected');
    expect(rejectRes.body.data.paymentRejectionReason).toBe('UTR not found in bank statement');
    expect(rejectRes.body.data.payment).toBe(false);

    // Other customer cannot submit UTR on this order -> 403
    const crossSubmit = await request(app)
      .post(`/api/order/${orderId}/upi-payment`)
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .send({ upiTransactionReference: '444445678904' });
    expect(crossSubmit.status).toBe(403);

    // Owner submits corrected UTR on same order -> 200, still 1 order total
    const resubmit = await request(app)
      .post(`/api/order/${orderId}/upi-payment`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ upiTransactionReference: '444445678904' });
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.paymentStatus).toBe('submitted');
    expect(resubmit.body.data.upiTransactionReference).toBe('444445678904');
    expect(resubmit.body.data.paymentRejectionReason).toBe('');
    expect(await orderModel.countDocuments({})).toBe(1);
  });

  it('prevents UTR submission or verification on cancelled orders', async () => {
    const placed = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 1 }],
      });
    const orderId = placed.body.order._id;
    expect(placed.body.order.paymentStatus).toBe('pending');

    const cancelRes = await request(app)
      .post(`/api/order/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed mind' });
    expect(cancelRes.status).toBe(200);

    const submitCancelled = await request(app)
      .post(`/api/order/${orderId}/upi-payment`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ upiTransactionReference: '455545678905' });
    expect(submitCancelled.status).toBe(400);
  });
});
