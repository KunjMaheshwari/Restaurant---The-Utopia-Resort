import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import contactModel from '../models/contactModel.js';
import otpChallengeModel from '../models/otpChallengeModel.js';
import { hashPassword } from '../services/authService.js';
import {
  FIVE_SYNTHETIC_CUSTOMERS,
  FIVE_SYNTHETIC_FOODS,
  cleanupFiveRecordSuite,
  getFiveRecordCounts,
  seedFiveRecordSuite,
} from '../scripts/seedFiveRecordTestSuite.js';

let mongoServer;
let app;
let adminToken;
let baselineFoodId;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.PROTOTYPE_MODE = 'true';
  process.env.JWT_SECRET = 'utopia-audit-five-records-secret-key-2026';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri('utopia_resort_e2e_test'));
  await Promise.all([
    userModel.syncIndexes(),
    foodModel.syncIndexes(),
    orderModel.syncIndexes(),
    reservationModel.syncIndexes(),
    stayInquiryModel.syncIndexes(),
    eventInquiryModel.syncIndexes(),
    contactModel.syncIndexes(),
    otpChallengeModel.syncIndexes(),
  ]);

  app = createApp();

  // Create one unrelated baseline admin and one unrelated baseline dish to prove selective cleanup safety
  await userModel.create({
    name: 'Audit Super Admin',
    email: 'audit-admin@theutopiaresort.example.com',
    password: await hashPassword('AuditAdmin#2026!'),
    role: 'admin',
    emailVerified: true,
    isActive: true,
  });

  const baselineDish = await foodModel.create({
    name: 'Baseline Approved Shahi Paneer',
    description: 'Unrelated baseline menu item that must never be deleted by test cleanup.',
    price: 330,
    category: 'Pure Veg',
    image: '/assets/food/pure-veg-dish-1.webp',
    isVegetarian: true,
    available: true,
  });
  baselineFoodId = baselineDish._id.toString();

  const loginRes = await request(app)
    .post('/api/user/admin/login')
    .send({ email: 'audit-admin@theutopiaresort.example.com', password: 'AuditAdmin#2026!' });
  adminToken = loginRes.body.token;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Five-Record Synthetic Dataset, Dashboard Reconciliation & Full Endpoint Audit', () => {
  it('idempotently seeds 5 distinct records per major entity without duplicating on re-run', async () => {
    const firstRun = await seedFiveRecordSuite();
    expect(firstRun).toEqual({
      customers: 5,
      foods: 5,
      orders: 7,
      upiOrders: 5,
      reservations: 5,
      stayInquiries: 5,
      eventInquiries: 5,
      contacts: 5,
    });

    // Re-running must be 100% idempotent
    const secondRun = await seedFiveRecordSuite();
    expect(secondRun).toEqual(firstRun);

    // Verify all 5 seeded dishes + baseline dish are 100% vegetarian
    const allFoods = await foodModel.find({}).lean();
    expect(allFoods.length).toBe(6);
    expect(allFoods.every((f) => f.isVegetarian !== false)).toBe(true);
  });

  it('reconciles Admin Dashboard analytics exactly against actual MongoDB records (COD vs UPI revenue)', async () => {
    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(dashRes.status).toBe(200);
    const data = dashRes.body.data;

    // 7 non-cancelled orders: COD (750 + 570 = 1320) + UPI_QR (440 + 530 + 660 + 290 + 830 = 2750) = 4070
    expect(data.orders.total).toBe(7);
    expect(data.revenue.totalSales).toBe(4070);
    expect(data.revenue.codRevenue).toBe(1320);
    expect(data.revenue.upiRevenue).toBe(2750);
    // Paid/Verified: COD#2 (570) + UPI#5 (660) + UPI#7 (830) = 2060
    expect(data.revenue.paidRevenue).toBe(2060);

    expect(data.customers.total).toBe(5);
    expect(data.reservations.total).toBe(5);
    expect(data.reservations.confirmed).toBe(1);
    expect(data.reservations.rejected).toBe(1);
    expect(data.stayInquiries.total).toBe(5);
    expect(data.stayInquiries.byRoomCategory.length).toBe(5);
    expect(data.events.total).toBe(5);
    expect(data.contacts.total).toBe(5);
    expect(data.recentActivity.length).toBeGreaterThan(0);
  });

  it('supports Admin filtering, search, pagination, and customer detail inspection across all 5-record modules', async () => {
    const auth = { Authorization: `Bearer ${adminToken}` };

    // Menu sorting & filtering
    const ascMenu = await request(app).get('/api/menu?sort=price_asc&available=true');
    expect(ascMenu.status).toBe(200);
    const prices = ascMenu.body.data.map((i) => i.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    // Unavailable 5th dish must be excluded when available=true
    expect(ascMenu.body.data.some((i) => i.name === FIVE_SYNTHETIC_FOODS[4].name)).toBe(false);

    // UPI filter queues
    const [subUpi, rejUpi, verUpi, pendUpi] = await Promise.all([
      request(app).get('/api/order/upi/pending?paymentStatus=submitted').set(auth),
      request(app).get('/api/order/upi/pending?paymentStatus=rejected').set(auth),
      request(app).get('/api/order/upi/pending?paymentStatus=verified').set(auth),
      request(app).get('/api/order/upi/pending?paymentStatus=pending').set(auth),
    ]);
    expect(subUpi.body.data).toHaveLength(1);
    expect(rejUpi.body.data).toHaveLength(1);
    expect(verUpi.body.data).toHaveLength(2);
    expect(pendUpi.body.data).toHaveLength(1);

    // Admin Customer Directory & Single Customer Spend/Activity
    const custList = await request(app).get('/api/admin/customers?search=Riya').set(auth);
    expect(custList.status).toBe(200);
    expect(custList.body.data).toHaveLength(1);
    expect(custList.body.data[0].email).toBe('riya.test2@example.com');
    expect(custList.body.data[0].orderCount).toBe(2);
    expect(custList.body.data[0].totalSpent).toBe(1400); // 570 + 830

    const custDetail = await request(app)
      .get(`/api/admin/customers/${custList.body.data[0]._id}`)
      .set(auth);
    expect(custDetail.status).toBe(200);
    expect(custDetail.body.data.orders).toHaveLength(2);
    expect(custDetail.body.data.reservations).toHaveLength(1);
    expect(custDetail.body.data.stayInquiries).toHaveLength(1);
    expect(custDetail.body.data.eventInquiries).toHaveLength(1);
  });

  it('verifies Contact honeypot protection, duplicate spam cooldown, Gallery API, Prototype config, and OpenAPI docs', async () => {
    // Honeypot filled -> returns 200 silently without saving spam to DB
    const beforeCount = await contactModel.countDocuments({});
    const botRes = await request(app).post('/api/contact').send({
      name: 'Spam Bot',
      email: 'bot@example.com',
      phone: '+919000009999',
      subject: 'Buy links',
      message: 'Automated spam payload that filled hidden website field',
      website: 'https://spam-bot.example.org',
    });
    expect(botRes.status).toBe(200);
    expect(await contactModel.countDocuments({})).toBe(beforeCount);

    // Valid contact submission + immediate duplicate rejection (429)
    const validContact = {
      name: 'Genuine Visitor',
      email: 'visitor.unique@example.com',
      phone: '+919000008888',
      subject: 'Table Inquiry Question',
      message: 'Do you offer high-chairs for toddlers in the dining hall?',
    };
    const firstMsg = await request(app).post('/api/contact').send(validContact);
    expect(firstMsg.status).toBe(201);

    const dupMsg = await request(app).post('/api/contact').send(validContact);
    expect(dupMsg.status).toBe(429);

    // Public endpoints: /api/gallery, /api/config/mode, /api/docs.json, /api/accommodation/rooms
    const [galRes, modeRes, docsRes, roomsRes] = await Promise.all([
      request(app).get('/api/gallery'),
      request(app).get('/api/config/mode'),
      request(app).get('/api/docs.json'),
      request(app).get('/api/accommodation/rooms'),
    ]);
    expect(galRes.status).toBe(200);
    expect(modeRes.status).toBe(200);
    expect(modeRes.body.data.prototypeMode).toBe(true);
    expect(modeRes.body.data.payment.allowLiveStripe).toBe(false);
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.paths['/api/user/request-otp']).toBeTruthy();
    expect(docsRes.body.paths['/api/order/placeupi']).toBeTruthy();
    expect(roomsRes.status).toBe(200);
    expect(roomsRes.body.data).toHaveLength(5);
  });

  it('cleans up ONLY its own deterministic 5-record dataset and preserves unrelated baseline data', async () => {
    const cleanupResult = await cleanupFiveRecordSuite();
    expect(cleanupResult.deleted).toEqual({
      customers: 5,
      foods: 5,
      orders: 7,
      reservations: 5,
      stayInquiries: 5,
      eventInquiries: 5,
      contacts: 5,
    });

    const postCounts = await getFiveRecordCounts();
    expect(Object.values(postCounts).every((n) => n === 0)).toBe(true);

    // Unrelated baseline dish, admin account, and genuine visitor contact message MUST still exist
    expect(await foodModel.findById(baselineFoodId)).toBeTruthy();
    expect(await userModel.findOne({ email: 'audit-admin@theutopiaresort.example.com' })).toBeTruthy();
    expect(await contactModel.findOne({ email: 'visitor.unique@example.com' })).toBeTruthy();
    expect(FIVE_SYNTHETIC_CUSTOMERS).toHaveLength(5);
  });
});
