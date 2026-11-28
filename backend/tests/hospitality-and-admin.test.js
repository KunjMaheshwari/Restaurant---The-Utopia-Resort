import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import contactModel from '../models/contactModel.js';

let mongoServer;
let app;
let adminToken;
let customerToken;
let customerId;
let otherCustomerToken;
let paneerFood;
let unavailableFood;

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

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'hospitality-admin-secret-key-2026';
  process.env.DELIVERY_CHARGE_INR = '50';
  process.env.TAX_RATE_PERCENT = '0';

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
    stayInquiryModel.deleteMany({}),
    eventInquiryModel.deleteMany({}),
    contactModel.deleteMany({}),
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

  const reg1 = await request(app).post('/api/user/register').send({
    name: 'Aarav Guest',
    email: 'guest@example.com',
    password: 'GuestPassword123',
  });
  customerToken = reg1.body.token;
  customerId = reg1.body.user.id;

  const reg2 = await request(app).post('/api/user/register').send({
    name: 'Other Guest',
    email: 'other@example.com',
    password: 'OtherPassword123',
  });
  otherCustomerToken = reg2.body.token;

  paneerFood = await foodModel.create({
    name: 'Paneer Lababdar',
    description: 'Rich tomato-cashew gravy with cottage cheese.',
    price: 340,
    category: 'Main Course',
    image: 'paneer.png',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Chef Special'],
    available: true,
    featured: true,
  });

  unavailableFood = await foodModel.create({
    name: 'Seasonal Mango Halwa',
    description: 'Summer specialty dessert.',
    price: 220,
    category: 'Desserts',
    image: 'halwa.png',
    isVegetarian: true,
    available: false,
    featured: false,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Menu, Cart Validation & Order Lifecycle', () => {
  it('supports menu categories, filtering, pagination, and rejects unsafe image URLs', async () => {
    const catRes = await request(app).get('/api/menu/categories');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.length).toBe(2);

    const availRes = await request(app).get('/api/menu?available=true&featured=true&page=1&limit=10');
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.length).toBe(1);
    expect(availRes.body.data[0].name).toBe('Paneer Lababdar');
    expect(availRes.body.pagination.total).toBe(1);

    const badImg = await request(app)
      .post('/api/menu')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'XSS Dish',
        description: 'Bad image test',
        category: 'Starters',
        price: 150,
        imageUrl: 'javascript:alert(1)',
      });
    expect(badImg.status).toBe(400);
  });

  it('rejects adding unavailable items to cart and validates cart totals on server', async () => {
    const unavailRes = await request(app)
      .post('/api/cart/add')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ itemId: unavailableFood._id.toString() });
    expect(unavailRes.status).toBe(400);

    await request(app)
      .post('/api/cart/add')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ itemId: paneerFood._id.toString() });

    const valRes = await request(app)
      .post('/api/cart/validate')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({});
    expect(valRes.status).toBe(200);
    expect(valRes.body.valid).toBe(true);
    expect(valRes.body.pricing.subtotal).toBe(340);
    expect(valRes.body.pricing.deliveryCharge).toBe(50);
    expect(valRes.body.pricing.totalAmount).toBe(390);
  });

  it('enforces order ownership, cancellation rules, and valid status transitions', async () => {
    const placed = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        address: validAddress,
        items: [{ _id: paneerFood._id.toString(), quantity: 2 }],
      });
    expect(placed.status).toBe(201);
    const orderId = placed.body.order._id;

    // Cross-user access must be forbidden
    const crossRead = await request(app)
      .get(`/api/order/${orderId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    expect(crossRead.status).toBe(403);

    // Owner can read and cancel while Food Processing
    const ownerRead = await request(app)
      .get(`/api/order/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.body.data.subtotal).toBe(680);

    const cancelRes = await request(app)
      .post(`/api/order/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed dining plans' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('Cancelled');

    // Transitioning a Cancelled order to Delivered must be rejected
    const invalidTransition = await request(app)
      .patch(`/api/order/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Delivered' });
    expect(invalidTransition.status).toBe(400);
  });
});

describe('Reservations, Stay Inquiries, Weddings & Contact Desk', () => {
  it('validates reservation dates/times, prevents duplicates, and supports customer history & cancel', async () => {
    const pastRes = await request(app).post('/api/reservations').send({
      name: 'Aarav Guest',
      phone: '+919876543210',
      email: 'guest@example.com',
      date: '2020-01-01',
      time: '08:00 PM',
      guests: 2,
    });
    expect(pastRes.status).toBe(400);

    const createRes = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: 'Aarav Guest',
        phone: '+919876543210',
        email: 'guest@example.com',
        date: '2027-01-15',
        time: '08:00 PM',
        guests: 4,
      });
    expect(createRes.status).toBe(201);
    const resId = createRes.body.data._id;

    // Duplicate booking for same email/date/time -> 409
    const dupRes = await request(app).post('/api/reservations').send({
      name: 'Aarav Guest',
      phone: '+919876543210',
      email: 'guest@example.com',
      date: '2027-01-15',
      time: '08:00 PM',
      guests: 4,
    });
    expect(dupRes.status).toBe(409);

    // Customer history
    const myRes = await request(app)
      .get('/api/reservations/my')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data.length).toBe(1);

    // Admin approves with notes
    const approveRes = await request(app)
      .patch(`/api/reservations/${resId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed', adminNotes: 'Window table reserved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('confirmed');
    expect(approveRes.body.data.adminNotes).toBe('Window table reserved');

    // Customer cancels own reservation
    const cancelRes = await request(app)
      .patch(`/api/reservations/${resId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');
  });

  it('validates stay inquiry check-in/check-out and preserves ResAvenue boundary', async () => {
    const roomDetail = await request(app).get('/api/accommodation/rooms/suite-room');
    expect(roomDetail.status).toBe(200);
    expect(roomDetail.body.data.amenities.length).toBeGreaterThan(3);
    expect(roomDetail.body.prototypeMode).toBe(true);
    expect(roomDetail.body.bookingBoundary.bookingUrl).toBe('/stay#stay-inquiry');

    // Same-day checkout (0 nights) rejected
    const badDates = await request(app).post('/api/accommodation/inquiries').send({
      guestName: 'Aarav Guest',
      email: 'guest@example.com',
      phone: '+919876543210',
      roomCategory: 'Suite Room',
      checkIn: '2027-02-10',
      checkOut: '2027-02-10',
    });
    expect(badDates.status).toBe(400);

    const stayRes = await request(app)
      .post('/api/accommodation/inquiries')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        guestName: 'Aarav Guest',
        email: 'guest@example.com',
        phone: '+919876543210',
        roomCategory: 'Suite Room',
        checkIn: '2027-02-10',
        checkOut: '2027-02-13',
        adults: 2,
        children: 1,
      });
    expect(stayRes.status).toBe(201);
    expect(stayRes.body.data.nights).toBe(3);
    expect(stayRes.body.data.bookingType).toBe('inquiry_only');

    const myStays = await request(app)
      .get('/api/accommodation/inquiries/my')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(myStays.status).toBe(200);
    expect(myStays.body.data.length).toBe(1);
  });

  it('persists wedding venue/budget details and handles contact spam protection', async () => {
    const eventRes = await request(app)
      .post('/api/events/inquiries')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: 'Aarav Guest',
        email: 'guest@example.com',
        phone: '+919876543210',
        eventType: 'Royal Wedding',
        eventDate: '2027-03-20',
        guestCount: 350,
        venuePreference: 'Grand Wedding Lawn',
        budgetRange: '₹15L - ₹25L',
      });
    expect(eventRes.status).toBe(201);
    expect(eventRes.body.data.venuePreference).toBe('Grand Wedding Lawn');
    expect(eventRes.body.data.budgetRange).toBe('₹15L - ₹25L');

    // Contact honeypot silently succeeds without saving
    const botRes = await request(app).post('/api/contact').send({
      name: 'Spam Bot',
      email: 'bot@spam.test',
      subject: 'Buy links',
      message: 'Spam message content',
      website: 'https://spam.test',
    });
    expect(botRes.status).toBe(200);
    expect(await contactModel.countDocuments({})).toBe(0);

    // Legitimate contact submission + duplicate cooldown
    const contactPayload = {
      name: 'Aarav Guest',
      email: 'guest@example.com',
      subject: 'Airport Transfer Inquiry',
      message: 'Do you arrange pickup from Bhopal airport?',
    };
    const c1 = await request(app).post('/api/contact').send(contactPayload);
    expect(c1.status).toBe(201);

    const c2 = await request(app).post('/api/contact').send(contactPayload);
    expect(c2.status).toBe(429);

    const adminContacts = await request(app)
      .get('/api/contact')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminContacts.status).toBe(200);
    expect(adminContacts.body.data.length).toBe(1);
  });
});

describe('Admin Dashboard Analytics, Customer Detail & Security Hardening', () => {
  it('computes accurate unified dashboard metrics from MongoDB and supports customer history', async () => {
    await request(app)
      .post('/api/order/placecod')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ address: validAddress, items: [{ _id: paneerFood._id.toString(), quantity: 2 }] });

    await request(app).post('/api/reservations').send({
      name: 'Aarav Guest',
      phone: '+919876543210',
      email: 'guest@example.com',
      date: '2027-04-01',
      time: '07:30 PM',
      guests: 2,
    });

    await request(app).post('/api/accommodation/inquiries').send({
      guestName: 'Aarav Guest',
      email: 'guest@example.com',
      phone: '+919876543210',
      roomCategory: 'Deluxe Room',
      checkIn: '2027-04-02',
      checkOut: '2027-04-04',
    });

    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.revenue.totalSales).toBe(730);
    expect(dashRes.body.data.orders.total).toBe(1);
    expect(dashRes.body.data.reservations.pending).toBe(1);
    expect(dashRes.body.data.stayInquiries.pending).toBe(1);
    expect(dashRes.body.data.customers.total).toBe(2);
    expect(dashRes.body.data.recentActivity.length).toBe(3);

    // Date filter excluding today returns 0 orders
    const emptyDash = await request(app)
      .get('/api/admin/dashboard?startDate=2020-01-01&endDate=2020-01-02')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(emptyDash.status).toBe(200);
    expect(emptyDash.body.data.orders.total).toBe(0);

    // Customer detail & unified history
    const detailRes = await request(app)
      .get(`/api/admin/customers/${customerId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.orders.length).toBe(1);
    expect(detailRes.body.data.reservations.length).toBe(1);

    const historyRes = await request(app)
      .get('/api/user/history')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.orders.length).toBe(1);
    expect(historyRes.body.data.stayInquiries.length).toBe(1);
  });

  it('neutralizes NoSQL injection, blocks disallowed CORS with 403, and sanitizes DB errors', async () => {
    const nosqlRes = await request(app)
      .post('/api/user/login')
      .send({ email: { $ne: '' }, password: 'anything' });
    expect(nosqlRes.status).toBe(400);

    const corsRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious-site.example');
    expect(corsRes.status).toBe(403);

    // Simulate unexpected DB error on foodModel.find -> sanitized 500 without leaking stack
    const findSpy = vi.spyOn(foodModel, 'find').mockImplementationOnce(() => {
      throw new Error('Simulated MongoDB topology failure');
    });
    const errRes = await request(app).get('/api/menu');
    findSpy.mockRestore();
    expect(errRes.status).toBe(500);
    expect(errRes.body.success).toBe(false);
    expect(errRes.body.message).toBe('An unexpected server error occurred.');
    expect(errRes.body.stack).toBeUndefined();
  });
});
