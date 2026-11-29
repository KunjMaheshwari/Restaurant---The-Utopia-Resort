import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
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
import { clearMockOtpStore, getLastMockOtpForDev } from '../services/emailService.js';

describe('Phase 4/6/7 — Five Distinct Synthetic Audit Datasets, API, Security & Safe Cleanup', () => {
  let mongoServer;
  let app;
  let adminToken;
  let availableDish;
  let unavailableDish;
  let baselineNonAuditContact;
  const AUDIT_RUN_ID = 'AUDIT-RUN-2026-11-29';

  const AUDIT_EMAILS = [
    'utopia.audit.001@example.com',
    'utopia.audit.002@example.com',
    'utopia.audit.003@example.com',
    'utopia.audit.004@example.com',
    'utopia.audit.005@example.com',
  ];

  const sessions = {};

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.PROTOTYPE_MODE = 'true';
    process.env.ENABLE_LOCAL_DEV_OTP_RETRIEVAL = 'true';
    process.env.JWT_SECRET = 'production-audit-five-dataset-secret-32chars!!';
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();

    // Seed authorized audit admin
    const adminHash = await bcrypt.hash('AuditAdminPass#2026', 10);
    await userModel.create({
      name: 'Audit Operations Admin',
      email: 'audit-admin@theutopiaresort.example.com',
      password: adminHash,
      role: 'admin',
      emailVerified: true,
      isActive: true,
    });

    const adminLogin = await request(app)
      .post('/api/user/admin/login')
      .send({ email: 'audit-admin@theutopiaresort.example.com', password: 'AuditAdminPass#2026' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;

    // Seed baseline menu items (1 available, 1 unavailable)
    availableDish = await foodModel.create({
      name: 'Audit Paneer Tikka Masala',
      description: 'Signature pure vegetarian cottage cheese curry.',
      price: 320,
      category: 'Pure Veg',
      image: '/assets/food/pure-veg-dish-1.webp',
      isVegetarian: true,
      available: true,
      featured: true,
    });

    unavailableDish = await foodModel.create({
      name: 'Audit Seasonal Rabri (Sold Out)',
      description: 'Temporarily unavailable seasonal sweet.',
      price: 180,
      category: 'Deserts',
      image: '/assets/food/pure-veg-dish-2.jpg',
      isVegetarian: true,
      available: false,
    });

    // Seed a non-audit record to prove safe cleanup never touches unrelated records
    baselineNonAuditContact = await contactModel.create({
      name: 'Existing Guest Record',
      email: 'existing.guest@example.com',
      phone: '+919900000099',
      subject: 'Baseline Guest Inquiry',
      message: 'Pre-existing non-audit concierge message that must survive cleanup.',
      status: 'new',
    });
  });

  afterAll(async () => {
    clearMockOtpStore();
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  it('Dataset 1 (utopia.audit.001@example.com): Email OTP lifecycle, COD delivered order, confirmed reservation, Suite Room stay, Wedding inquiry & contact', async () => {
    const email = AUDIT_EMAILS[0];

    // 1. Request OTP
    const reqOtp = await request(app).post('/api/user/request-otp').send({ email });
    expect(reqOtp.status).toBe(200);
    expect(reqOtp.body.success).toBe(true);
    // OTP must never leak in API response body
    expect(reqOtp.body.otp).toBeUndefined();
    const mockOtpEntry = getLastMockOtpForDev(email);
    expect(mockOtpEntry?.otp).toMatch(/^\d{6}$/);

    // 2. Enforce resend cooldown
    const rapidResend = await request(app).post('/api/user/request-otp').send({ email });
    expect(rapidResend.status).toBe(429);

    // 3. Reject incorrect OTP
    const wrongOtp = await request(app)
      .post('/api/user/verify-otp')
      .send({ email, otp: '000000', name: 'Audit Guest 001' });
    expect(wrongOtp.status).toBe(400);

    // 4. Verify valid OTP -> creates verified customer account
    const verifyOtp = await request(app)
      .post('/api/user/verify-otp')
      .send({ email, otp: mockOtpEntry.otp, name: 'Audit Guest 001' });
    expect(verifyOtp.status).toBe(200);
    expect(verifyOtp.body.success).toBe(true);
    expect(verifyOtp.body.token).toBeTruthy();
    sessions.c1 = { token: verifyOtp.body.token, userId: verifyOtp.body.user.id };

    // 5. Add to cart + place COD order -> Admin marks Delivered
    await request(app)
      .post('/api/cart/add')
      .set('Authorization', `Bearer ${sessions.c1.token}`)
      .send({ itemId: String(availableDish._id) })
      .expect(200);

    const codOrder = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${sessions.c1.token}`)
      .send({
        items: [{ _id: String(availableDish._id), quantity: 2 }],
        address: {
          firstName: 'Audit001',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000101',
          street: 'Suite 101',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(codOrder.status).toBe(201);
    expect(codOrder.body.order.amount).toBe(690); // 2 * 320 + 50 delivery
    sessions.c1.orderId = codOrder.body.order._id;

    await request(app)
      .post('/api/order/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId: sessions.c1.orderId, status: 'Delivered' })
      .expect(200);

    // 6. Table reservation -> Admin confirms
    const res1 = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sessions.c1.token}`)
      .send({
        name: 'Audit Guest 001',
        email,
        phone: '+919000000101',
        date: '2027-05-10',
        time: '19:30',
        guests: 4,
        specialRequest: `${AUDIT_RUN_ID} window table`,
      });
    expect(res1.status).toBe(201);
    sessions.c1.reservationId = res1.body.data._id;

    // Duplicate reservation prevention check
    const dupRes = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sessions.c1.token}`)
      .send({
        name: 'Audit Guest 001',
        email,
        phone: '+919000000101',
        date: '2027-05-10',
        time: '19:30',
        guests: 4,
      });
    expect(dupRes.status).toBe(409);

    await request(app)
      .patch(`/api/reservations/${sessions.c1.reservationId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed' })
      .expect(200);

    // 7. Stay inquiry (Suite Room), Wedding inquiry, Contact message
    const stay1 = await request(app)
      .post('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${sessions.c1.token}`)
      .send({
        guestName: 'Audit Guest 001',
        email,
        phone: '+919000000101',
        roomCategory: 'Suite Room',
        checkIn: '2027-06-01',
        checkOut: '2027-06-03',
        adults: 2,
        children: 1,
        specialRequests: AUDIT_RUN_ID,
      });
    expect(stay1.status).toBe(201);

    const event1 = await request(app)
      .post('/api/events/inquiries')
      .set('Authorization', `Bearer ${sessions.c1.token}`)
      .send({
        name: 'Audit Guest 001',
        email,
        phone: '+919000000101',
        eventType: 'Destination Wedding',
        eventDate: '2027-11-15',
        guestCount: 250,
        budgetRange: '₹15L - ₹25L',
        message: `${AUDIT_RUN_ID} royal palace wedding`,
      });
    expect(event1.status).toBe(201);

    const contact1 = await request(app)
      .post('/api/contact')
      .send({
        name: 'Audit Guest 001',
        email,
        phone: '+919000000101',
        subject: 'Airport Transfer Inquiry',
        message: `${AUDIT_RUN_ID} concierge inquiry regarding airport transfer.`,
      });
    expect(contact1.status).toBe(201);
  });

  it('Dataset 2 (utopia.audit.002@example.com): Email normalization, Direct UPI QR invalid & valid UTR, Admin UPI verification, Premier Room & Banquet', async () => {
    const email = AUDIT_EMAILS[1];

    const reg = await request(app).post('/api/user/register').send({
      name: 'Audit Guest 002',
      email: email.toUpperCase(), // Tests email normalization
      password: 'AuditPassword2#2026',
    });
    expect(reg.status).toBe(201);
    sessions.c2 = { token: reg.body.token, userId: reg.body.user.id };

    // Invalid UTR rejected
    const badUtr = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${sessions.c2.token}`)
      .send({
        items: [{ _id: String(availableDish._id), quantity: 1 }],
        upiTransactionReference: 'BAD',
        address: {
          firstName: 'Audit002',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000102',
          street: 'Premier 202',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(badUtr.status).toBe(400);

    // Valid synthetic UTR submitted
    const upiOrder = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${sessions.c2.token}`)
      .send({
        items: [{ _id: String(availableDish._id), quantity: 1 }],
        upiTransactionReference: 'AUDITUTR20260002',
        address: {
          firstName: 'Audit002',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000102',
          street: 'Premier 202',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(upiOrder.status).toBe(201);
    expect(upiOrder.body.order.paymentStatus).toBe('submitted');
    expect(upiOrder.body.order.payment).toBe(false);
    sessions.c2.orderId = upiOrder.body.order._id;

    // Customer cannot self-verify UPI payment
    const selfVerify = await request(app)
      .patch(`/api/order/${sessions.c2.orderId}/upi/verify`)
      .set('Authorization', `Bearer ${sessions.c2.token}`);
    expect(selfVerify.status).toBe(403);

    // Admin verifies synthetic UPI order
    const adminVerify = await request(app)
      .patch(`/api/order/${sessions.c2.orderId}/upi/verify`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminVerify.status).toBe(200);
    expect(adminVerify.body.data.paymentStatus).toBe('verified');
    expect(adminVerify.body.data.payment).toBe(true);

    // Reservation cancelled by customer
    const res2 = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sessions.c2.token}`)
      .send({
        name: 'Audit Guest 002',
        email,
        phone: '+919000000102',
        date: '2027-05-12',
        time: '20:00',
        guests: 2,
      });
    expect(res2.status).toBe(201);
    await request(app)
      .patch(`/api/reservations/${res2.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${sessions.c2.token}`)
      .expect(200);

    // Premier Room stay & Reception Banquet event
    await request(app)
      .post('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${sessions.c2.token}`)
      .send({
        guestName: 'Audit Guest 002',
        email,
        phone: '+919000000102',
        roomCategory: 'Premier Room',
        checkIn: '2027-06-05',
        checkOut: '2027-06-07',
        adults: 2,
        specialRequests: AUDIT_RUN_ID,
      })
      .expect(201);

    await request(app)
      .post('/api/events/inquiries')
      .set('Authorization', `Bearer ${sessions.c2.token}`)
      .send({
        name: 'Audit Guest 002',
        email,
        phone: '+919000000102',
        eventType: 'Reception / Banquet',
        eventDate: '2027-11-20',
        guestCount: 150,
        message: AUDIT_RUN_ID,
      })
      .expect(201);
  });

  it('Dataset 3 (utopia.audit.003@example.com): Duplicate UTR block, Admin UPI rejection + customer resubmission, rejected reservation, Cottage Room & Conference', async () => {
    const email = AUDIT_EMAILS[2];
    const reg = await request(app).post('/api/user/register').send({
      name: 'Audit Guest 003',
      email,
      password: 'AuditPassword3#2026',
    });
    expect(reg.status).toBe(201);
    sessions.c3 = { token: reg.body.token, userId: reg.body.user.id };

    // Duplicate UTR from Dataset 2 must be blocked (409)
    const dupUtr = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${sessions.c3.token}`)
      .send({
        items: [{ _id: String(availableDish._id), quantity: 1 }],
        upiTransactionReference: 'AUDITUTR20260002',
        address: {
          firstName: 'Audit003',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000103',
          street: 'Cottage 303',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(dupUtr.status).toBe(409);

    // Place with unique UTR -> Admin rejects with reason -> Customer resubmits corrected UTR
    const upi3 = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', `Bearer ${sessions.c3.token}`)
      .send({
        items: [{ _id: String(availableDish._id), quantity: 1 }],
        upiTransactionReference: 'AUDITUTR20260003A',
        address: {
          firstName: 'Audit003',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000103',
          street: 'Cottage 303',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(upi3.status).toBe(201);
    sessions.c3.orderId = upi3.body.order._id;

    const rejectRes = await request(app)
      .patch(`/api/order/${sessions.c3.orderId}/upi/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Synthetic audit mismatch test' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.paymentStatus).toBe('rejected');

    const resubmit = await request(app)
      .post(`/api/order/${sessions.c3.orderId}/upi-payment`)
      .set('Authorization', `Bearer ${sessions.c3.token}`)
      .send({ upiTransactionReference: 'AUDITUTR20260003B' });
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.paymentStatus).toBe('submitted');

    // Reservation rejected by admin
    const res3 = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${sessions.c3.token}`)
      .send({
        name: 'Audit Guest 003',
        email,
        phone: '+919000000103',
        date: '2027-05-14',
        time: '21:00',
        guests: 6,
      });
    expect(res3.status).toBe(201);
    await request(app)
      .patch(`/api/reservations/${res3.body.data._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'rejected' })
      .expect(200);

    await request(app)
      .post('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${sessions.c3.token}`)
      .send({
        guestName: 'Audit Guest 003',
        email,
        phone: '+919000000103',
        roomCategory: 'Cottage Family Room',
        checkIn: '2027-06-10',
        checkOut: '2027-06-12',
        adults: 4,
        specialRequests: AUDIT_RUN_ID,
      })
      .expect(201);

    await request(app)
      .post('/api/events/inquiries')
      .set('Authorization', `Bearer ${sessions.c3.token}`)
      .send({
        name: 'Audit Guest 003',
        email,
        phone: '+919000000103',
        eventType: 'Corporate Conference',
        eventDate: '2027-11-25',
        guestCount: 80,
        message: AUDIT_RUN_ID,
      })
      .expect(201);
  });

  it('Dataset 4 (utopia.audit.004@example.com): Unavailable dish blocked, cancelled COD order excluded from revenue, Deluxe Room & honeypot contact', async () => {
    const email = AUDIT_EMAILS[3];
    const reg = await request(app).post('/api/user/register').send({
      name: 'Audit Guest 004',
      email,
      password: 'AuditPassword4#2026',
    });
    expect(reg.status).toBe(201);
    sessions.c4 = { token: reg.body.token, userId: reg.body.user.id };

    // Unavailable dish cannot be ordered
    const blockedDish = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${sessions.c4.token}`)
      .send({
        items: [{ _id: String(unavailableDish._id), quantity: 1 }],
        address: {
          firstName: 'Audit004',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000104',
          street: 'Deluxe 404',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(blockedDish.status).toBe(400);

    // Place valid COD order then cancel
    const cod4 = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${sessions.c4.token}`)
      .send({
        items: [{ _id: String(availableDish._id), quantity: 1 }],
        address: {
          firstName: 'Audit004',
          lastName: AUDIT_RUN_ID,
          email,
          phone: '+919000000104',
          street: 'Deluxe 404',
          city: 'Sanchi',
          state: 'MP',
          zipcode: '464661',
          country: 'India',
        },
      });
    expect(cod4.status).toBe(201);
    await request(app)
      .post(`/api/order/${cod4.body.order._id}/cancel`)
      .set('Authorization', `Bearer ${sessions.c4.token}`)
      .send({})
      .expect(200);

    // Honeypot bot submission silently ignored (not persisted)
    const botRes = await request(app)
      .post('/api/contact')
      .send({
        name: 'Spam Bot',
        email,
        phone: '+919000000104',
        subject: 'Spam Offer',
        message: 'Spam payload with honeypot filled',
        website: 'https://spam.example.invalid',
      });
    expect(botRes.status).toBe(200);
    const botSaved = await contactModel.findOne({ email, name: 'Spam Bot' });
    expect(botSaved).toBeNull();

    // Deluxe Room stay inquiry
    await request(app)
      .post('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${sessions.c4.token}`)
      .send({
        guestName: 'Audit Guest 004',
        email,
        phone: '+919000000104',
        roomCategory: 'Deluxe Room',
        checkIn: '2027-06-15',
        checkOut: '2027-06-17',
        adults: 2,
        specialRequests: AUDIT_RUN_ID,
      })
      .expect(201);
  });

  it('Dataset 5 (utopia.audit.005@example.com) + Security, Isolation, Dashboard Consistency & Safe Audit Cleanup', async () => {
    const email = AUDIT_EMAILS[4];
    const reg = await request(app).post('/api/user/register').send({
      name: 'Audit Guest 005',
      email,
      password: 'AuditPassword5#2026',
    });
    expect(reg.status).toBe(201);
    sessions.c5 = { token: reg.body.token, userId: reg.body.user.id };

    // Interconnected Room stay inquiry & Engagement event
    await request(app)
      .post('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${sessions.c5.token}`)
      .send({
        guestName: 'Audit Guest 005',
        email,
        phone: '+919000000105',
        roomCategory: 'Interconnected Room',
        checkIn: '2027-06-20',
        checkOut: '2027-06-22',
        adults: 4,
        specialRequests: AUDIT_RUN_ID,
      })
      .expect(201);

    // Cross-customer data isolation: Dataset 5 CANNOT cancel Dataset 1's order or reservation
    const crossOrder = await request(app)
      .post(`/api/order/${sessions.c1.orderId}/cancel`)
      .set('Authorization', `Bearer ${sessions.c5.token}`)
      .send({});
    expect([403, 404]).toContain(crossOrder.status);

    const crossRes = await request(app)
      .patch(`/api/reservations/${sessions.c1.reservationId}/cancel`)
      .set('Authorization', `Bearer ${sessions.c5.token}`);
    expect([403, 404]).toContain(crossRes.status);

    // Customer cannot access Admin endpoints
    const custAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${sessions.c5.token}`);
    expect(custAdmin.status).toBe(403);

    // MongoDB operator injection blocked
    const nosqlLogin = await request(app)
      .post('/api/user/login')
      .send({ email: { $ne: '' }, password: { $ne: '' } });
    expect(nosqlLogin.status).toBe(400);

    // Admin Dashboard & Analytics consistency check:
    // Gross non-cancelled totalSales = ₹690 (COD Delivered) + ₹370 (UPI Verified) + ₹370 (UPI Submitted unverified) = ₹1430
    // Paid/Verified revenue ONLY = ₹690 (COD Delivered) + ₹370 (UPI Verified) = ₹1060 (unverified UPI & cancelled COD strictly excluded!)
    const analytics = await request(app)
      .get('/api/order/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.totalOrders).toBe(4);
    expect(analytics.body.data.completedOrders).toBe(1);
    expect(analytics.body.data.totalSales).toBe(1430);
    expect(analytics.body.data.paidRevenue).toBe(1060);
    expect(analytics.body.data.codSales).toBe(690);
    expect(analytics.body.data.verifiedUpiSales).toBe(370);
    expect(analytics.body.data.pendingUpiSales).toBe(370);

    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.revenue.totalSales).toBe(1430);
    expect(dash.body.data.revenue.paidRevenue).toBe(1060);
    expect(dash.body.data.customers.total).toBe(5);
    expect(dash.body.data.stayInquiries.total).toBe(5);
    expect(dash.body.data.reservations.total).toBe(3);

    // Admin suspends & reactivates ONLY synthetic Dataset 5
    await request(app)
      .patch(`/api/admin/customers/${sessions.c5.userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    const suspendedCheck = await request(app)
      .get('/api/user/profile')
      .set('Authorization', `Bearer ${sessions.c5.token}`);
    expect(suspendedCheck.status).toBe(403);

    await request(app)
      .patch(`/api/admin/customers/${sessions.c5.userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true })
      .expect(200);

    // SAFE CLEANUP: Delete ONLY records belonging to AUDIT_EMAILS
    const auditUsers = await userModel.find({ email: { $in: AUDIT_EMAILS } }).select('_id');
    const auditUserIds = auditUsers.map((u) => String(u._id));
    await orderModel.deleteMany({ userId: { $in: auditUserIds } });
    await reservationModel.deleteMany({ email: { $in: AUDIT_EMAILS } });
    await stayInquiryModel.deleteMany({ email: { $in: AUDIT_EMAILS } });
    await eventInquiryModel.deleteMany({ email: { $in: AUDIT_EMAILS } });
    await contactModel.deleteMany({ email: { $in: AUDIT_EMAILS } });
    await userModel.deleteMany({ email: { $in: AUDIT_EMAILS } });

    // Confirm zero audit records remain AND non-audit baseline record is untouched
    expect(await userModel.countDocuments({ email: { $in: AUDIT_EMAILS } })).toBe(0);
    expect(await orderModel.countDocuments({ userId: { $in: auditUserIds } })).toBe(0);
    const survivor = await contactModel.findById(baselineNonAuditContact._id);
    expect(survivor).not.toBeNull();
    expect(survivor.email).toBe('existing.guest@example.com');
  });
});
