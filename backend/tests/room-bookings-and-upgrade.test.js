import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import otpChallengeModel from '../models/otpChallengeModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import revokedTokenModel from '../models/revokedTokenModel.js';
import {
  Room,
  RoomAvailability,
  RoomBooking,
  RoomBookingGuest,
  RoomBookingStatusHistory,
} from '../src/modules/roomBookings/roomBooking.model.js';
import { provisionEnvAdmin } from '../src/utils/adminProvision.js';
import { escapeCsvCell } from '../src/utils/csv.js';
import { clearMockOtpStore, getLastMockOtpForDev } from '../services/emailService.js';
import {
  clearNotificationDedupCache,
  dispatchNotification,
  setNotificationResendOverride,
} from '../services/notificationService.js';

let mongoServer;
let app;

const futureIso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.PROTOTYPE_MODE = 'true';
  process.env.JWT_SECRET = 'test-upgrade-jwt-secret-key-2026-secure';
  process.env.OTP_EXPIRY_MINUTES = '5';
  process.env.OTP_MAX_ATTEMPTS = '5';
  process.env.OTP_RESEND_COOLDOWN_SECONDS = '60';

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all([
    userModel.syncIndexes(),
    otpChallengeModel.syncIndexes(),
    orderModel.syncIndexes(),
    Room.syncIndexes(),
    RoomAvailability.syncIndexes(),
    RoomBooking.syncIndexes(),
    revokedTokenModel.syncIndexes(),
  ]);
  app = createApp();
});

afterEach(async () => {
  clearMockOtpStore();
  clearNotificationDedupCache();
  setNotificationResendOverride(null);
  delete process.env.ADMIN_USERNAME;
  delete process.env.ADMIN_PASSWORD_HASH;
  delete process.env.ADMIN_EMAIL;
  await Promise.all([
    userModel.deleteMany({}),
    otpChallengeModel.deleteMany({}),
    foodModel.deleteMany({}),
    orderModel.deleteMany({}),
    revokedTokenModel.deleteMany({}),
    RoomAvailability.deleteMany({}),
    RoomBookingGuest.deleteMany({}),
    RoomBookingStatusHistory.deleteMany({}),
    RoomBooking.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

const registerViaOtp = async (email, name) => {
  const reqRes = await request(app).post('/api/user/request-otp').send({ email });
  expect(reqRes.status).toBe(200);
  const otp = getLastMockOtpForDev(email)?.otp;
  expect(otp).toMatch(/^\d{6}$/);
  const verRes = await request(app).post('/api/user/verify-otp').send({ email, otp, name });
  expect(verRes.status).toBe(200);
  expect(verRes.body.token).toBeTruthy();
  return verRes.body;
};

describe('Upgrade Suite: Env Admin Provisioning, Lockout & Security', () => {
  it('provisions admin from ADMIN_USERNAME + ADMIN_PASSWORD_HASH, never leaks username/password, and enforces lockout', async () => {
    const testSecret = 'DynamicTestSecret#2026!';
    process.env.ADMIN_USERNAME = 'namami';
    process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(testSecret, 10);

    const prov = await provisionEnvAdmin();
    expect(prov.provisioned).toBe(true);
    expect(prov.action).toBe('created');

    // Successful login by username (no email required!)
    const okRes = await request(app)
      .post('/api/user/admin/login')
      .send({ username: 'namami', password: testSecret });
    expect(okRes.status).toBe(200);
    expect(okRes.body.user.role).toBe('admin');
    expect(okRes.body.user.username).toBeUndefined();
    expect(okRes.body.user.password).toBeUndefined();

    // Email OTP must never authenticate or downgrade an admin account
    const adminUser = await userModel.findOne({ username: 'namami' });
    const otpReq = await request(app).post('/api/user/request-otp').send({ email: adminUser.email });
    expect(otpReq.status).toBe(200); // generic anti-enumeration response
    expect(getLastMockOtpForDev(adminUser.email)).toBeNull();

    // 5 consecutive failed logins trigger account lockout (429)
    for (let i = 0; i < 4; i += 1) {
      const fail = await request(app)
        .post('/api/user/admin/login')
        .send({ username: 'namami', password: 'wrong-password' });
      expect(fail.status).toBe(401);
    }
    const locked = await request(app)
      .post('/api/user/admin/login')
      .send({ username: 'namami', password: 'wrong-password' });
    expect(locked.status).toBe(429);

    const blockedEvenIfCorrect = await request(app)
      .post('/api/user/admin/login')
      .send({ username: 'namami', password: testSecret });
    expect(blockedEvenIfCorrect.status).toBe(429);
  });

  it('serves /api/ready readiness check and neutralizes CSV formula injection', async () => {
    const ready = await request(app).get('/api/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.ready).toBe(true);

    expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('@evil')).toBe("'@evil");
    expect(escapeCsvCell('hello, world')).toBe('"hello, world"');
  });

  it('handles Resend provider failure non-destructively and deduplicates repeated events', async () => {
    setNotificationResendOverride(async () => ({ error: { message: 'Temporary outage' } }));
    const failed = await dispatchNotification({
      type: 'room_booking_received',
      recipient: 'guest@example.com',
      subject: 'Test',
      payload: { bookingReference: 'UTP-RM-TEST01', roomCategory: 'Suite Room' },
      dedupKey: 'dedup-key-1',
    });
    expect(failed.delivered).toBe(false);

    const dup = await dispatchNotification({
      type: 'room_booking_received',
      recipient: 'guest@example.com',
      subject: 'Test',
      payload: {},
      dedupKey: 'dedup-key-1',
    });
    expect(dup.skipped).toBe(true);
    expect(dup.reason).toBe('duplicate_event');
  });
});

describe('Upgrade Suite: Five Independent Synthetic Customer Datasets + Room Bookings + Food Order Revenue', () => {
  it('verifies OTP auth, room bookings, food orders, isolation, admin stats, CSV export & logout across 5 datasets', async () => {
    const adminPass = 'AdminTestPass#2026!';
    process.env.ADMIN_USERNAME = 'namami';
    process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(adminPass, 10);
    await provisionEnvAdmin();

    const adminLogin = await request(app)
      .post('/api/user/admin/login')
      .send({ username: 'namami', password: adminPass });
    const adminToken = adminLogin.body.token;

    const dish = await foodModel.create({
      name: 'Royal Paneer Tikka',
      description: 'Charcoal grilled cottage cheese.',
      price: 350,
      image: '/assets/food/paneer.jpg',
      category: 'Starters',
      available: true,
    });

    const customers = [
      { email: 'c1.aarav@example.com', name: 'Aarav Sharma', phone: '+91 9800000001', room: 'Suite Room', method: 'COD', payAction: 'deliver' },
      { email: 'c2.diya@example.com', name: 'Diya Patel', phone: '+91 9800000002', room: 'Premier Room', method: 'UPI_QR', utr: '412345678901', payAction: 'verify' },
      { email: 'c3.kabir@example.com', name: 'Kabir Mehta', phone: '+91 9800000003', room: 'Cottage Family Room', method: 'UPI_QR', utr: '412345678902', payAction: 'leave_submitted' },
      { email: 'c4.ananya@example.com', name: 'Ananya Verma', phone: '+91 9800000004', room: 'Deluxe Room', method: 'UPI_QR', utr: '412345678903', payAction: 'reject' },
      { email: 'c5.rohan@example.com', name: 'Rohan Joshi', phone: '+91 9800000005', room: 'Interconnected Room', method: 'COD', payAction: 'leave_pending' },
    ];

    const sessions = [];
    for (let idx = 0; idx < customers.length; idx += 1) {
      const c = customers[idx];
      const auth = await registerViaOtp(c.email, c.name);
      const token = auth.token;

      // Profile retrieval
      const prof = await request(app)
        .get('/api/user/profile')
        .set('Authorization', `Bearer ${token}`);
      expect(prof.status).toBe(200);
      expect(prof.body.profile.email).toBe(c.email);

      // Room booking request (always Pending Confirmation!)
      const checkIn = futureIso(5 + idx * 5);
      const checkOut = futureIso(7 + idx * 5);
      const rbRes = await request(app)
        .post('/api/room-bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          customerName: c.name,
          email: c.email,
          phone: c.phone,
          roomCategory: c.room,
          numberOfRooms: 1,
          checkIn,
          checkOut,
          adults: 2,
          children: idx % 2,
          specialRequests: `Quiet floor for ${c.name}`,
          guests: [{ fullName: c.name, guestType: 'adult', age: 30 }],
          idempotencyKey: `rb-idem-${idx}`,
        });
      expect(rbRes.status).toBe(201);
      expect(rbRes.body.data.bookingReference).toMatch(/^UTP-RM-\d{8}-[A-Z0-9]{6}$/);
      expect(rbRes.body.data.bookingStatus).toBe('Pending');
      expect(rbRes.body.data.paymentStatus).toBe('Pending');

      // Duplicate overlap rejected (409)
      const dupOverlap = await request(app)
        .post('/api/room-bookings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          customerName: c.name,
          email: c.email,
          phone: c.phone,
          roomCategory: c.room,
          numberOfRooms: 1,
          checkIn,
          checkOut,
          adults: 2,
        });
      expect(dupOverlap.status).toBe(409);

      // Food order
      const addr = {
        firstName: c.name.split(' ')[0],
        lastName: c.name.split(' ')[1],
        email: c.email,
        street: `Room 10${idx + 1}`,
        city: 'Sanchi',
        state: 'MP',
        zipcode: '464661',
        country: 'India',
        phone: c.phone,
      };
      const orderEndpoint = c.method === 'UPI_QR' ? '/api/order/placeupi' : '/api/order/placecod';
      const orderRes = await request(app)
        .post(orderEndpoint)
        .set('Authorization', `Bearer ${token}`)
        .send({
          address: addr,
          items: [{ _id: dish._id.toString(), quantity: 1 }],
          specialInstructions: 'Less spicy please',
          ...(c.utr ? { upiTransactionReference: c.utr } : {}),
        });
      expect(orderRes.status).toBe(201);
      expect(orderRes.body.order.orderReference).toMatch(/^UTP-FD-\d{8}-[A-Z0-9]{6}$/);

      // Customer history includes both roomBookings & orders
      const hist = await request(app)
        .get('/api/user/history')
        .set('Authorization', `Bearer ${token}`);
      expect(hist.status).toBe(200);
      expect(hist.body.data.roomBookings.length).toBe(1);
      expect(hist.body.data.orders.length).toBe(1);

      sessions.push({ ...c, token, refreshToken: auth.refreshToken, booking: rbRes.body.data, order: orderRes.body.order });
    }

    // Strict customer isolation: customer 0 cannot access customer 1's booking or order
    const crossBooking = await request(app)
      .get(`/api/room-bookings/${sessions[1].booking._id}`)
      .set('Authorization', `Bearer ${sessions[0].token}`);
    expect(crossBooking.status).toBe(403);

    const crossCancel = await request(app)
      .post(`/api/room-bookings/${sessions[1].booking._id}/cancel`)
      .set('Authorization', `Bearer ${sessions[0].token}`);
    expect(crossCancel.status).toBe(403);

    const customerAdminAttempt = await request(app)
      .get('/api/room-bookings/admin/all')
      .set('Authorization', `Bearer ${sessions[0].token}`);
    expect(customerAdminAttempt.status).toBe(403);

    // Admin actions: confirm 1st booking, reject 2nd, add note
    const confirmRes = await request(app)
      .patch(`/api/room-bookings/${sessions[0].booking._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ bookingStatus: 'Confirmed', adminNotes: 'Suite ready.' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.bookingStatus).toBe('Confirmed');

    const noteRes = await request(app)
      .post(`/api/room-bookings/${sessions[0].booking._id}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ note: 'Requested early check-in at 11 AM' });
    expect(noteRes.status).toBe(200);

    // Food order payments: deliver c1 COD (400), verify c2 UPI (400), leave c3 submitted (400), reject c4 (400), leave c5 pending COD (400)
    await request(app)
      .post('/api/order/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId: sessions[0].order._id, status: 'Delivered' });
    await request(app)
      .patch(`/api/order/${sessions[1].order._id}/upi/verify`)
      .set('Authorization', `Bearer ${adminToken}`);
    await request(app)
      .patch(`/api/order/${sessions[3].order._id}/upi/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'UTR not found in bank statement' });

    // Strict revenue check: 350 dish + 50 delivery = 400 each
    // Collected = c1 COD delivered (400) + c2 UPI verified (400) = 800
    // Pending UPI = c3 submitted (400) ONLY (NOT rejected c4!)
    const analytics = await request(app)
      .get('/api/order/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.totalOrders).toBe(5);
    expect(analytics.body.data.codCollectedRevenue).toBe(400);
    expect(analytics.body.data.verifiedUpiSales).toBe(400);
    expect(analytics.body.data.pendingUpiSales).toBe(400);
    expect(analytics.body.data.rejectedUpiSales).toBe(400);
    expect(analytics.body.data.totalCollectedRevenue).toBe(800);

    // Room booking stats + CSV exports
    const rbStats = await request(app)
      .get('/api/room-bookings/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rbStats.status).toBe(200);
    expect(rbStats.body.data.totalBookings).toBe(5);
    expect(rbStats.body.data.confirmedBookings).toBe(1);
    expect(rbStats.body.data.pendingBookings).toBe(4);
    expect(rbStats.body.data.bookingRevenue).toBe(0); // none verified yet

    const rbCsv = await request(app)
      .get('/api/room-bookings/admin/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rbCsv.status).toBe(200);
    expect(rbCsv.headers['content-type']).toContain('text/csv');
    expect(rbCsv.text).toContain('Booking Reference');

    const ordCsv = await request(app)
      .get('/api/order/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ordCsv.status).toBe(200);
    expect(ordCsv.headers['content-type']).toContain('text/csv');
    expect(ordCsv.text).toContain('Order Reference');

    // Logout revokes token cleanly for all 5 customers
    for (const s of sessions) {
      const out = await request(app)
        .post('/api/user/logout')
        .set('Authorization', `Bearer ${s.token}`)
        .send({ refreshToken: s.refreshToken });
      expect(out.status).toBe(200);
      const afterLogout = await request(app)
        .get('/api/user/profile')
        .set('Authorization', `Bearer ${s.token}`);
      expect(afterLogout.status).toBe(401);
    }
  });

  it('prevents overbooking atomically when RoomAvailability inventory is configured and releases on cancel', async () => {
    const c1 = await registerViaOtp('inv1@example.com', 'Guest One');
    const c2 = await registerViaOtp('inv2@example.com', 'Guest Two');

    const d1 = futureIso(40);
    const d2 = futureIso(41);
    await RoomAvailability.create([
      { roomCategory: 'Deluxe Room', date: d1, totalRooms: 1, reservedRooms: 0, blockedRooms: 0, isBlocked: false },
    ]);

    const b1 = await request(app)
      .post('/api/room-bookings')
      .set('Authorization', `Bearer ${c1.token}`)
      .send({
        customerName: 'Guest One',
        email: 'inv1@example.com',
        phone: '+91 9811111111',
        roomCategory: 'Deluxe Room',
        numberOfRooms: 1,
        checkIn: d1,
        checkOut: d2,
        adults: 2,
      });
    expect(b1.status).toBe(201);
    expect(b1.body.data.bookingMode).toBe('live_inventory');

    // Second customer tries same last room -> 409 conflict
    const b2 = await request(app)
      .post('/api/room-bookings')
      .set('Authorization', `Bearer ${c2.token}`)
      .send({
        customerName: 'Guest Two',
        email: 'inv2@example.com',
        phone: '+91 9822222222',
        roomCategory: 'Deluxe Room',
        numberOfRooms: 1,
        checkIn: d1,
        checkOut: d2,
        adults: 2,
      });
    expect(b2.status).toBe(409);

    // First customer cancels -> room released!
    const cancelRes = await request(app)
      .post(`/api/room-bookings/${b1.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${c1.token}`);
    expect(cancelRes.status).toBe(200);

    // Second customer can now book the released room
    const b2Retry = await request(app)
      .post('/api/room-bookings')
      .set('Authorization', `Bearer ${c2.token}`)
      .send({
        customerName: 'Guest Two',
        email: 'inv2@example.com',
        phone: '+91 9822222222',
        roomCategory: 'Deluxe Room',
        numberOfRooms: 1,
        checkIn: d1,
        checkOut: d2,
        adults: 2,
      });
    expect(b2Retry.status).toBe(201);
  });
});
