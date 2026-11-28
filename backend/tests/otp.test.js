import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import otpChallengeModel from '../models/otpChallengeModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import { hashPassword } from '../services/authService.js';
import {
  clearMockOtpStore,
  getLastMockOtpForDev,
  setResendSenderOverride,
} from '../services/emailService.js';
import { generateSixDigitOtp, hashOtp, verifyOtpHash } from '../services/otpService.js';

let mongoServer;
let app;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.PROTOTYPE_MODE = 'true';
  process.env.JWT_SECRET = 'test-otp-jwt-secret-key-2026-secure';
  process.env.OTP_EXPIRY_MINUTES = '5';
  process.env.OTP_MAX_ATTEMPTS = '5';
  process.env.OTP_RESEND_COOLDOWN_SECONDS = '60';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    userModel.syncIndexes(),
    otpChallengeModel.syncIndexes(),
    orderModel.syncIndexes(),
  ]);
  app = createApp();
});

afterEach(async () => {
  process.env.PROTOTYPE_MODE = 'true';
  delete process.env.ENABLE_OTP_RATE_LIMIT_IN_TEST;
  setResendSenderOverride(null);
  clearMockOtpStore();
  await Promise.all([
    otpChallengeModel.deleteMany({}),
    userModel.deleteMany({}),
    foodModel.deleteMany({}),
    orderModel.deleteMany({}),
    reservationModel.deleteMany({}),
    stayInquiryModel.deleteMany({}),
    eventInquiryModel.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Email OTP Authentication & Customer Data Retrieval', () => {
  it('generates cryptographically secure 6-digit OTPs and verifies keyed hashes safely', () => {
    const otp = generateSixDigitOtp();
    expect(otp).toMatch(/^\d{6}$/);

    const digest = hashOtp('Guest@Example.com', otp);
    expect(digest).not.toContain(otp);
    expect(digest.length).toBe(64);
    expect(verifyOtpHash('guest@example.com', otp, digest)).toBe(true);
    expect(verifyOtpHash('other@example.com', otp, digest)).toBe(false);
    expect(verifyOtpHash('guest@example.com', '000000', digest)).toBe(false);
  });

  it('registers a new customer via Prototype mock OTP, never exposes OTP in response, and prevents reuse under concurrency', async () => {
    const email = 'new-otp-guest@example.com';

    const reqRes = await request(app)
      .post('/api/user/request-otp')
      .send({ email: '  New-OTP-Guest@Example.COM  ' });

    expect(reqRes.status).toBe(200);
    expect(reqRes.body.success).toBe(true);
    expect(reqRes.body.prototypeMode).toBe(true);
    // OTP must NEVER appear in public API response
    expect(JSON.stringify(reqRes.body)).not.toMatch(/\b\d{6}\b/);

    // Stored challenge in MongoDB must only store hash, never plaintext OTP
    const mockDelivery = getLastMockOtpForDev(email);
    expect(mockDelivery?.otp).toMatch(/^\d{6}$/);
    const challengeDoc = await otpChallengeModel.findOne({ email }).lean();
    expect(challengeDoc).toBeTruthy();
    expect(challengeDoc.otpHash).not.toBe(mockDelivery.otp);
    expect(challengeDoc.consumedAt).toBeNull();

    // Simultaneous OTP verification requests: only ONE must succeed (atomic single-use)
    const [verA, verB] = await Promise.all([
      request(app).post('/api/user/verify-otp').send({ email, otp: mockDelivery.otp }),
      request(app).post('/api/user/verify-otp').send({ email, otp: mockDelivery.otp }),
    ]);

    const statuses = [verA.status, verB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 400]);

    const winner = verA.status === 200 ? verA : verB;
    expect(winner.body.success).toBe(true);
    expect(winner.body.isNewUser).toBe(true);
    expect(winner.body.token).toBeTruthy();
    expect(winner.body.refreshToken).toBeTruthy();
    expect(winner.body.user.role).toBe('customer');
    expect(winner.body.user.emailVerified).toBe(true);
    expect(winner.body.user.email).toBe(email);

    // Subsequent replay must fail
    const replayRes = await request(app)
      .post('/api/user/verify-otp')
      .send({ email, otp: mockDelivery.otp });
    expect(replayRes.status).toBe(400);

    // Profile retrieval works with issued JWT
    const profileRes = await request(app)
      .get('/api/user/profile')
      .set('Authorization', `Bearer ${winner.body.token}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.profile.email).toBe(email);
    expect(profileRes.body.profile.emailVerified).toBe(true);
    expect(profileRes.body.profile.status).toBe('active');
    expect(String(profileRes.body.profile.customerId)).toBe(String(winner.body.user.id));
  });

  it('enforces resend cooldown, invalid OTP attempt limits (max 5), and OTP expiry', async () => {
    const email = 'limits-guest@example.com';

    const firstReq = await request(app).post('/api/user/request-otp').send({ email });
    expect(firstReq.status).toBe(200);

    // Immediate resend must be throttled with 429
    const secondReq = await request(app).post('/api/user/request-otp').send({ email });
    expect(secondReq.status).toBe(429);
    expect(secondReq.body.retryAfterSeconds).toBeGreaterThan(0);

    // 4 wrong attempts -> 400, 5th wrong attempt -> 429 and challenge invalidated
    const realOtp = getLastMockOtpForDev(email).otp;
    const wrongOtp = realOtp === '111111' ? '222222' : '111111';
    for (let i = 1; i <= 4; i += 1) {
      const bad = await request(app).post('/api/user/verify-otp').send({ email, otp: wrongOtp });
      expect(bad.status).toBe(400);
      expect(bad.body.attemptsRemaining).toBe(5 - i);
    }
    const fifthBad = await request(app).post('/api/user/verify-otp').send({ email, otp: wrongOtp });
    expect(fifthBad.status).toBe(429);

    // Even the real OTP must now be rejected because challenge was invalidated
    const afterLock = await request(app).post('/api/user/verify-otp').send({ email, otp: realOtp });
    expect(afterLock.status).toBe(400);

    // Test OTP expiry
    const expiredEmail = 'expired-guest@example.com';
    const expReq = await request(app).post('/api/user/request-otp').send({ email: expiredEmail });
    expect(expReq.status).toBe(200);
    const expOtp = getLastMockOtpForDev(expiredEmail).otp;

    await otpChallengeModel.updateOne(
      { email: expiredEmail },
      { $set: { expiresAt: new Date(Date.now() - 5000) } }
    );

    const expVerify = await request(app)
      .post('/api/user/verify-otp')
      .send({ email: expiredEmail, otp: expOtp });
    expect(expVerify.status).toBe(400);
    expect(expVerify.body.message).toMatch(/expired/i);
  });

  it('preserves existing customer ID, password login, and full history when signing in with Email OTP', async () => {
    const email = 'legacy-customer@example.com';
    const passwordHash = await hashPassword('LegacyPass123!');
    const existingCustomer = await userModel.create({
      name: 'Legacy Heritage Guest',
      email,
      password: passwordHash,
      phone: '+919876543210',
      role: 'customer',
      emailVerified: false,
    });

    const food = await foodModel.create({
      name: 'Shahi Paneer',
      description: 'Rich heritage gravy',
      price: 340,
      category: 'Pure Veg',
      image: '/assets/food/pure-veg-dish-1.webp',
      available: true,
    });

    const order = await orderModel.create({
      userId: existingCustomer._id.toString(),
      items: [{ _id: food._id.toString(), name: food.name, price: food.price, quantity: 2 }],
      amount: 730,
      address: {
        firstName: 'Legacy',
        lastName: 'Guest',
        email,
        street: 'Mahal Suite 101',
        city: 'Sanchi',
        state: 'MP',
        zipcode: '464661',
        country: 'India',
        phone: '+919876543210',
      },
      paymentMethod: 'COD',
      paymentStatus: 'pending',
    });

    await reservationModel.create({
      userId: existingCustomer._id.toString(),
      name: 'Legacy Heritage Guest',
      email,
      phone: '+919876543210',
      date: '2026-12-20',
      time: '19:30',
      guests: 4,
    });

    await stayInquiryModel.create({
      userId: existingCustomer._id.toString(),
      guestName: 'Legacy Heritage Guest',
      email,
      phone: '+919876543210',
      roomCategory: 'Suite Room',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      adults: 2,
    });

    await eventInquiryModel.create({
      userId: existingCustomer._id.toString(),
      name: 'Legacy Heritage Guest',
      email,
      phone: '+919876543210',
      eventDate: '2026-12-24',
      eventType: 'Royal / Mahal Wedding',
      guestCount: 120,
    });

    // Request & Verify OTP
    await request(app).post('/api/user/request-otp').send({ email });
    const otp = getLastMockOtpForDev(email).otp;
    const verRes = await request(app).post('/api/user/verify-otp').send({ email, otp });

    expect(verRes.status).toBe(200);
    expect(verRes.body.isNewUser).toBe(false);
    expect(String(verRes.body.user.id)).toBe(String(existingCustomer._id));
    expect(verRes.body.user.name).toBe('Legacy Heritage Guest');
    expect(verRes.body.user.phone).toBe('+919876543210');
    expect(verRes.body.user.emailVerified).toBe(true);

    // No duplicate user created
    expect(await userModel.countDocuments({ email })).toBe(1);

    // Existing password login still works
    const pwLogin = await request(app)
      .post('/api/user/login')
      .send({ email, password: 'LegacyPass123!' });
    expect(pwLogin.status).toBe(200);

    // All customer data endpoints return preserved records for this customer
    const authHeader = { Authorization: `Bearer ${verRes.body.token}` };
    const [ordersRes, orderDetailRes, resvRes, staysRes, eventsRes, historyRes] =
      await Promise.all([
        request(app).get('/api/user/orders').set(authHeader),
        request(app).get(`/api/user/orders/${order._id}`).set(authHeader),
        request(app).get('/api/user/reservations').set(authHeader),
        request(app).get('/api/user/stay-inquiries').set(authHeader),
        request(app).get('/api/user/event-inquiries').set(authHeader),
        request(app).get('/api/user/history').set(authHeader),
      ]);

    expect(ordersRes.status).toBe(200);
    expect(ordersRes.body.data).toHaveLength(1);
    expect(orderDetailRes.status).toBe(200);
    expect(String(orderDetailRes.body.data._id)).toBe(String(order._id));
    expect(resvRes.status).toBe(200);
    expect(resvRes.body.data).toHaveLength(1);
    expect(staysRes.status).toBe(200);
    expect(staysRes.body.data).toHaveLength(1);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.data).toHaveLength(1);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.orders).toHaveLength(1);
    expect(historyRes.body.data.reservations).toHaveLength(1);
  });

  it('blocks unauthorized access, prevents cross-customer IDOR, and preserves admin RBAC without enumeration', async () => {
    // Unauthorized profile/orders access
    expect((await request(app).get('/api/user/profile')).status).toBe(401);
    expect((await request(app).get('/api/user/orders')).status).toBe(401);

    // Create Customer A + Customer B via OTP
    await request(app).post('/api/user/request-otp').send({ email: 'cust-a@example.com' });
    const verA = await request(app)
      .post('/api/user/verify-otp')
      .send({ email: 'cust-a@example.com', otp: getLastMockOtpForDev('cust-a@example.com').otp });

    await request(app).post('/api/user/request-otp').send({ email: 'cust-b@example.com' });
    const verB = await request(app)
      .post('/api/user/verify-otp')
      .send({ email: 'cust-b@example.com', otp: getLastMockOtpForDev('cust-b@example.com').otp });

    const orderA = await orderModel.create({
      userId: String(verA.body.user.id),
      items: [{ _id: 'item1', name: 'Dal Tadka', price: 220, quantity: 1 }],
      amount: 270,
      address: {
        firstName: 'Cust',
        lastName: 'A',
        email: 'cust-a@example.com',
        street: 'Room 1',
        city: 'Sanchi',
        state: 'MP',
        zipcode: '464661',
        country: 'India',
        phone: '+919876543210',
      },
      paymentMethod: 'COD',
      paymentStatus: 'pending',
    });

    // Customer B cannot access Customer A's order even if supplying Customer A's ID
    const crossOrderRes = await request(app)
      .get(`/api/user/orders/${orderA._id}?userId=${verA.body.user.id}`)
      .set('Authorization', `Bearer ${verB.body.token}`);
    expect(crossOrderRes.status).toBe(404);

    const listB = await request(app)
      .get(`/api/user/orders?userId=${verA.body.user.id}`)
      .set('Authorization', `Bearer ${verB.body.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data).toHaveLength(0);

    // Admin account protection: generic 200 on request-otp, no OTP created, role never downgraded
    const adminEmail = 'admin-rbac@example.com';
    await userModel.create({
      name: 'Resort Admin',
      email: adminEmail,
      password: await hashPassword('AdminStrongPass123!'),
      role: 'admin',
      emailVerified: true,
    });

    const adminOtpReq = await request(app).post('/api/user/request-otp').send({ email: adminEmail });
    expect(adminOtpReq.status).toBe(200);
    expect(getLastMockOtpForDev(adminEmail)).toBeNull();
    expect(await otpChallengeModel.countDocuments({ email: adminEmail })).toBe(0);

    // Even if a challenge existed for admin email, verify-otp must block with 403 and preserve admin role
    await otpChallengeModel.create({
      email: adminEmail,
      otpHash: hashOtp(adminEmail, '654321'),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      attempts: 0,
      maxAttempts: 5,
    });
    const adminOtpVer = await request(app)
      .post('/api/user/verify-otp')
      .send({ email: adminEmail, otp: '654321' });
    expect(adminOtpVer.status).toBe(403);

    const adminRecord = await userModel.findOne({ email: adminEmail });
    expect(adminRecord.role).toBe('admin');

    // Admin login via existing RBAC still works
    const adminLogin = await request(app)
      .post('/api/user/admin/login')
      .send({ email: adminEmail, password: 'AdminStrongPass123!' });
    expect(adminLogin.status).toBe(200);
  });

  it('handles Resend provider failure gracefully in non-prototype mode and cleans up failed challenge', async () => {
    process.env.PROTOTYPE_MODE = 'false';
    setResendSenderOverride(async () => ({
      data: null,
      error: { name: 'validation_error', message: 'Domain not verified' },
    }));

    const email = 'provider-fail@example.com';
    const res = await request(app).post('/api/user/request-otp').send({ email });
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    // Failed challenge must be removed so customer is not stuck behind a 60s cooldown
    expect(await otpChallengeModel.countDocuments({ email })).toBe(0);
  });

  it('enforces per-email and per-IP rate limiting on OTP requests when active', async () => {
    process.env.ENABLE_OTP_RATE_LIMIT_IN_TEST = 'true';
    process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';

    const email = 'ratelimit-guest@example.com';
    const statuses = [];
    for (let i = 0; i < 6; i += 1) {
      const r = await request(app).post('/api/user/request-otp').send({ email });
      statuses.push(r.status);
    }

    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(statuses[5]).toBe(429);
    process.env.OTP_RESEND_COOLDOWN_SECONDS = '60';
  });
});
