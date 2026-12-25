import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';

let mongoServer;
let app;
let adminToken;
let customerToken;
let sampleFood;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'utopia-test-jwt-secret-key-2026';
  process.env.DELIVERY_CHARGE_INR = '50';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
}, 60000);

beforeEach(async () => {
  await Promise.all([
    userModel.deleteMany({}),
    foodModel.deleteMany({}),
    orderModel.deleteMany({}),
    reservationModel.deleteMany({}),
  ]);

  const adminPassword = await bcrypt.hash('AdminPass123!', 10);
  await userModel.create({
    name: 'Resort Admin',
    email: 'admin@theutopiaresort.com',
    password: adminPassword,
    role: 'admin',
  });

  const adminLogin = await request(app)
    .post('/api/user/admin/login')
    .send({ email: 'admin@theutopiaresort.com', password: 'AdminPass123!' });
  adminToken = adminLogin.body.token;

  const reg = await request(app)
    .post('/api/user/register')
    .send({ name: 'Aarav Guest', email: 'guest@example.com', password: 'GuestPassword123' });
  customerToken = reg.body.token;

  sampleFood = await foodModel.create({
    name: 'Paneer Tikka Masala',
    description: 'Chargrilled cottage cheese simmered in spiced tomato gravy.',
    price: 320,
    category: 'Pure Veg',
    image: 'sample.png',
    available: true,
    featured: true,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Health & Auth Security', () => {
  it('returns healthy status from /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('rejects invalid credentials on login', async () => {
    const res = await request(app)
      .post('/api/user/login')
      .send({ email: 'guest@example.com', password: 'WrongPassword' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('blocks customers from admin login', async () => {
    const res = await request(app)
      .post('/api/user/admin/login')
      .send({ email: 'guest@example.com', password: 'GuestPassword123' });
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });
});

describe('RBAC Admin Authorization', () => {
  it('blocks unauthenticated and non-admin requests to admin endpoints', async () => {
    const publicOrders = await request(app).get('/api/order/list');
    expect(publicOrders.status).toBe(401);

    const customerOrders = await request(app)
      .get('/api/order/list')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(customerOrders.status).toBe(403);

    const customerRemove = await request(app)
      .post('/api/food/remove')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ id: sampleFood._id.toString() });
    expect(customerRemove.status).toBe(403);

    const customerAnalytics = await request(app)
      .get('/api/order/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(customerAnalytics.status).toBe(403);
  });

  it('allows admin to update food availability and delete food', async () => {
    const updateRes = await request(app)
      .put(`/api/food/${sampleFood._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 350, available: false });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.price).toBe(350);
    expect(updateRes.body.data.available).toBe(false);

    const delRes = await request(app)
      .post('/api/food/remove')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ id: sampleFood._id.toString() });
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);
  });
});

describe('Cart, Server-Side Pricing, COD Orders & Payment Verification', () => {
  const validAddress = {
    firstName: 'Aarav',
    lastName: 'Guest',
    email: 'guest@example.com',
    street: 'Suite 104, Utopia Resort',
    city: 'Sanchi',
    state: 'Madhya Pradesh',
    zipcode: '464661',
    country: 'India',
    phone: '+918982249102',
  };

  it('adds, retrieves, removes, and clears cart items', async () => {
    const id = sampleFood._id.toString();
    await request(app).post('/api/cart/add').set('token', customerToken).send({ itemId: id });
    await request(app).post('/api/cart/add').set('token', customerToken).send({ itemId: id });

    let cartRes = await request(app).post('/api/cart/get').set('token', customerToken).send({});
    expect(cartRes.body.cartData[id]).toBe(2);

    await request(app).post('/api/cart/remove').set('token', customerToken).send({ itemId: id });
    cartRes = await request(app).post('/api/cart/get').set('token', customerToken).send({});
    expect(cartRes.body.cartData[id]).toBe(1);

    await request(app).post('/api/cart/clear').set('token', customerToken).send({});
    cartRes = await request(app).post('/api/cart/get').set('token', customerToken).send({});
    expect(cartRes.body.cartData).toEqual({});
  });

  it('calculates order amount strictly on server and ignores client-tampered totals', async () => {
    const orderRes = await request(app)
      .post('/api/order/placecod')
      .set('token', customerToken)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 2, price: 1 }],
        amount: 2, // Tampered client total
        idempotencyKey: 'idem-test-1',
      });

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.order.amount).toBe(320 * 2 + 50); // 690 INR
    expect(orderRes.body.order.payment).toBe(false);
    expect(orderRes.body.order.paymentMethod).toBe('COD');

    // Duplicate idempotencyKey returns existing order instead of creating a duplicate
    const dupRes = await request(app)
      .post('/api/order/placecod')
      .set('token', customerToken)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 2 }],
        idempotencyKey: 'idem-test-1',
      });
    expect(dupRes.status).toBe(200);
    const totalOrders = await orderModel.countDocuments({});
    expect(totalOrders).toBe(1);
  });

  it('prevents marking orders as paid without valid Stripe session verification', async () => {
    const orderRes = await request(app)
      .post('/api/order/placecod')
      .set('token', customerToken)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 1 }],
      });

    const orderId = orderRes.body.order._id;
    const spoofRes = await request(app)
      .post('/api/order/verify')
      .set('token', customerToken)
      .send({ orderId, success: 'true' });

    expect(spoofRes.status).toBe(400);
    const refreshed = await orderModel.findById(orderId);
    expect(refreshed.payment).toBe(false);
  });

  it('returns real dashboard analytics and lets admin update order status', async () => {
    const orderRes = await request(app)
      .post('/api/order/placecod')
      .set('token', customerToken)
      .send({
        address: validAddress,
        items: [{ _id: sampleFood._id.toString(), quantity: 2 }],
      });

    const analyticsRes = await request(app)
      .get('/api/order/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.totalOrders).toBe(1);
    expect(analyticsRes.body.data.totalSales).toBe(690);

    const statusRes = await request(app)
      .post('/api/order/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId: orderRes.body.order._id, status: 'Delivered' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('Delivered');
    expect(statusRes.body.data.payment).toBe(true);
  });
});

const futureIsoDate = (daysAhead = 10) => {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
};

describe('Reservation Inquiries API', () => {
  it('validates and persists customer reservation inquiries and restricts listing to admin', async () => {
    const res = await request(app).post('/api/reservations').send({
      name: 'Priya Verma',
      phone: '+91 9876543210',
      email: 'priya@example.com',
      date: futureIsoDate(15),
      time: '08:00 PM',
      guests: 4,
      specialRequests: 'Garden view seating',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');

    const unauthList = await request(app).get('/api/reservations');
    expect(unauthList.status).toBe(401);

    const adminList = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.length).toBe(1);
  });
});

describe('Stage 2 Domain APIs: Events, Accommodation, Customers, Menu, Gallery & Docs', () => {
  it('persists wedding/event inquiries and restricts listing & updates to admin', async () => {
    const createRes = await request(app).post('/api/events/inquiries').send({
      name: 'Rohan Malhotra',
      email: 'rohan@example.com',
      phone: '+91 9826012345',
      eventType: 'Royal / Mahal Wedding',
      eventDate: futureIsoDate(22),
      guestCount: 250,
      requirements: 'Mahal hall with lawn dinner',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('new');

    const unauth = await request(app).get('/api/events/inquiries');
    expect(unauth.status).toBe(401);

    const listRes = await request(app)
      .get('/api/events/inquiries')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const patchRes = await request(app)
      .patch(`/api/events/inquiries/${createRes.body.data._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'contacted' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('contacted');
  });

  it('serves all 5 verified rooms and persists pending stay inquiries', async () => {
    const roomsRes = await request(app).get('/api/accommodation/rooms');
    expect(roomsRes.status).toBe(200);
    expect(roomsRes.body.data.length).toBe(5);
    expect(roomsRes.body.prototypeMode).toBe(true);
    expect(roomsRes.body.bookingBoundary.mode).toBe('prototype_demo');
    expect(roomsRes.body.bookingBoundary.bookingUrl).toBe('/stay#stay-inquiry');

    const stayRes = await request(app).post('/api/accommodation/inquiries').send({
      guestName: 'Meera Joshi',
      email: 'meera@example.com',
      phone: '+91 9876501234',
      roomCategory: 'Suite Room',
      checkIn: futureIsoDate(10),
      checkOut: futureIsoDate(12),
      adults: 2,
      children: 1,
    });
    expect(stayRes.status).toBe(201);
    expect(stayRes.body.data.status).toBe('pending');

    const adminStays = await request(app)
      .get('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminStays.status).toBe(200);
    expect(adminStays.body.data.length).toBe(1);
  });

  it('serves RESTful /api/menu, admin customer directory without password hashes, gallery, and OpenAPI docs', async () => {
    const menuRes = await request(app).get('/api/menu');
    expect(menuRes.status).toBe(200);
    expect(menuRes.body.data.length).toBe(1);

    const singleRes = await request(app).get(`/api/menu/${sampleFood._id}`);
    expect(singleRes.status).toBe(200);
    expect(singleRes.body.data.name).toBe('Paneer Tikka Masala');

    const custRes = await request(app)
      .get('/api/admin/customers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(custRes.status).toBe(200);
    expect(custRes.body.data.length).toBeGreaterThanOrEqual(2);
    expect(custRes.body.data[0].password).toBeUndefined();

    const docsRes = await request(app).get('/api/docs.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe('3.0.3');

    // Stripe webhook rejects unsigned/unconfigured requests cleanly
    const webhookRes = await request(app)
      .post('/api/order/webhook')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ id: 'evt_test' }));
    expect([400, 503]).toContain(webhookRes.status);
  });
});
