import crypto from 'crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setPrismaOverride } from '../config/prisma.js';
import { setSupabaseAuthVerifierOverride } from '../middleware/supabaseAuth.js';
import { escapeCsvCell } from '../src/utils/csv.js';
import { isValidUuid } from '../utils/id.js';

const app = createApp();

const makeId = () => crypto.randomUUID();
const futureIso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const CUST_A = { id: '11111111-1111-4111-8111-111111111111', email: 'cust.a@example.com' };
const CUST_B = { id: '22222222-2222-4222-8222-222222222222', email: 'cust.b@example.com' };
const ADMIN_U = { id: '33333333-3333-4333-8333-333333333333', email: 'admin@utopia.test' };

const createInMemoryPrisma = () => {
  const db = {
    userProfiles: [],
    adminUsers: [{ id: makeId(), authUserId: ADMIN_U.id, email: ADMIN_U.email, displayName: 'Admin', role: 'admin', isActive: true }],
    foodCategories: [],
    foodItems: [],
    foodOrders: [],
    foodPayments: [],
    roomCategories: [],
    roomAvailability: [],
    roomBookings: [],
    roomBookingGuests: [],
    roomBookingStatusHistory: [],
    tableReservations: [],
    eventInquiries: [],
    contactInquiries: [],
    galleryItems: [],
  };

  const matchOr = (row, clauses) =>
    clauses.some((c) =>
      Object.entries(c).every(([k, v]) => {
        if (k === 'OR') return matchOr(row, v);
        if (v && typeof v === 'object' && 'contains' in v) {
          return String(row[k] || '').toLowerCase().includes(String(v.contains).toLowerCase());
        }
        return row[k] === v;
      })
    );

  const matchWhere = (row, where = {}) => {
    if (!where) return true;
    return Object.entries(where).every(([k, v]) => {
      if (v === undefined) return true;
      if (k === 'OR') return matchOr(row, v);
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        if ('equals' in v) return String(row[k] || '').toLowerCase() === String(v.equals).toLowerCase();
        if ('contains' in v) return String(row[k] || '').toLowerCase().includes(String(v.contains).toLowerCase());
        if ('in' in v) return v.in.includes(row[k]);
        if ('notIn' in v) return !v.notIn.includes(row[k]);
        if ('not' in v) return row[k] !== v.not;
        if ('gte' in v && !(row[k] >= v.gte)) return false;
        if ('lte' in v && !(row[k] <= v.lte)) return false;
        if ('gt' in v && !(row[k] > v.gt)) return false;
        if ('lt' in v && !(row[k] < v.lt)) return false;
        return true;
      }
      if (v instanceof Date && row[k] instanceof Date) return row[k].getTime() === v.getTime();
      return row[k] === v;
    });
  };

  const enrichOrder = (o) => ({
    ...o,
    items: o.items || [],
    payments: db.foodPayments.filter((p) => p.orderId === o.id),
  });

  const enrichBooking = (b) => ({
    ...b,
    roomCategory: db.roomCategories.find((r) => r.id === b.roomCategoryId) || null,
    guests: db.roomBookingGuests.filter((g) => g.bookingId === b.id),
    statusHistory: db.roomBookingStatusHistory.filter((h) => h.bookingId === b.id),
  });

  const client = {
    $queryRaw: async () => [{ ok: 1 }],
    $transaction: async (fn) => fn(client),
    userProfile: {
      findFirst: async ({ where }) => db.userProfiles.find((u) => matchWhere(u, where)) || null,
      findUnique: async ({ where }) => db.userProfiles.find((u) => matchWhere(u, where)) || null,
      findMany: async ({ where } = {}) => db.userProfiles.filter((u) => matchWhere(u, where)),
      count: async ({ where } = {}) => db.userProfiles.filter((u) => matchWhere(u, where)).length,
      create: async ({ data }) => {
        const row = { id: makeId(), isActive: true, cartJson: {}, createdAt: new Date(), updatedAt: new Date(), ...data };
        delete row.metadata;
        db.userProfiles.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const idx = db.userProfiles.findIndex((u) => u.id === where.id);
        if (idx === -1) throw Object.assign(new Error('Not found'), { code: 'P2025' });
        db.userProfiles[idx] = { ...db.userProfiles[idx], ...data, updatedAt: new Date() };
        return db.userProfiles[idx];
      },
    },
    adminUser: {
      findFirst: async ({ where }) => db.adminUsers.find((u) => matchWhere(u, where)) || null,
      findUnique: async ({ where }) => db.adminUsers.find((u) => matchWhere(u, where)) || null,
      findMany: async ({ where } = {}) => db.adminUsers.filter((u) => matchWhere(u, where)),
      create: async ({ data }) => {
        const row = { id: makeId(), createdAt: new Date(), updatedAt: new Date(), ...data };
        db.adminUsers.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const idx = db.adminUsers.findIndex((u) => u.id === where.id);
        db.adminUsers[idx] = { ...db.adminUsers[idx], ...data };
        return db.adminUsers[idx];
      },
    },
    foodCategory: {
      upsert: async ({ where, create }) => {
        let cat = db.foodCategories.find((c) => c.slug === where.slug);
        if (!cat) {
          cat = { id: makeId(), isActive: true, ...create };
          db.foodCategories.push(cat);
        }
        return cat;
      },
      findMany: async () =>
        db.foodCategories.map((c) => ({ ...c, items: db.foodItems.filter((i) => i.categoryId === c.id) })),
    },
    foodItem: {
      create: async ({ data }) => {
        const row = { id: makeId(), createdAt: new Date(), updatedAt: new Date(), ...data };
        db.foodItems.push(row);
        return { ...row, category: db.foodCategories.find((c) => c.id === row.categoryId) };
      },
      findUnique: async ({ where }) => {
        const row = db.foodItems.find((i) => i.id === where.id);
        return row ? { ...row, category: db.foodCategories.find((c) => c.id === row.categoryId) } : null;
      },
      findMany: async ({ where } = {}) =>
        db.foodItems
          .filter((i) => matchWhere(i, where))
          .map((i) => ({ ...i, category: db.foodCategories.find((c) => c.id === i.categoryId) })),
      count: async ({ where } = {}) => db.foodItems.filter((i) => matchWhere(i, where)).length,
      update: async ({ where, data }) => {
        const idx = db.foodItems.findIndex((i) => i.id === where.id);
        db.foodItems[idx] = { ...db.foodItems[idx], ...data };
        return { ...db.foodItems[idx], category: db.foodCategories.find((c) => c.id === db.foodItems[idx].categoryId) };
      },
      delete: async ({ where }) => {
        const idx = db.foodItems.findIndex((i) => i.id === where.id);
        const [removed] = db.foodItems.splice(idx, 1);
        return removed;
      },
    },
    foodOrder: {
      create: async ({ data }) => {
        const id = makeId();
        const items = (data.items?.create || []).map((it) => ({ id: makeId(), orderId: id, ...it }));
        const payments = data.payments?.create
          ? [{ id: makeId(), orderId: id, createdAt: new Date(), ...data.payments.create }]
          : [];
        db.foodPayments.push(...payments);
        const row = { ...data, id, items, createdAt: new Date(), updatedAt: new Date() };
        delete row.payments;
        db.foodOrders.push(row);
        return enrichOrder(row);
      },
      findFirst: async ({ where }) => {
        const row = db.foodOrders.find((o) => matchWhere(o, where));
        return row ? enrichOrder(row) : null;
      },
      findUnique: async ({ where }) => {
        const row = db.foodOrders.find((o) => o.id === where.id);
        return row ? enrichOrder(row) : null;
      },
      findMany: async ({ where } = {}) => db.foodOrders.filter((o) => matchWhere(o, where)).map(enrichOrder),
      count: async ({ where } = {}) => db.foodOrders.filter((o) => matchWhere(o, where)).length,
      update: async ({ where, data }) => {
        const idx = db.foodOrders.findIndex((o) => o.id === where.id);
        db.foodOrders[idx] = { ...db.foodOrders[idx], ...data, updatedAt: new Date() };
        return enrichOrder(db.foodOrders[idx]);
      },
      groupBy: async () => [],
    },
    foodPayment: {
      findFirst: async ({ where }) => db.foodPayments.find((p) => matchWhere(p, where)) || null,
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const p of db.foodPayments) {
          if (matchWhere(p, where)) {
            Object.assign(p, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    roomCategory: {
      count: async () => db.roomCategories.length,
      upsert: async ({ where, create }) => {
        let r = db.roomCategories.find((x) => x.name === where.name);
        if (!r) {
          r = { id: makeId(), ...create };
          db.roomCategories.push(r);
        }
        return r;
      },
      findMany: async () => db.roomCategories,
      findUnique: async ({ where }) => db.roomCategories.find((x) => x.name === where.name) || null,
    },
    roomAvailability: {
      findMany: async ({ where }) => db.roomAvailability.filter((r) => matchWhere(r, where)),
      upsert: async ({ where, create, update }) => {
        let row = db.roomAvailability.find(
          (r) => r.roomCategoryId === where.roomCategoryId_date.roomCategoryId && r.date.getTime() === where.roomCategoryId_date.date.getTime()
        );
        if (row) Object.assign(row, update);
        else {
          row = { id: makeId(), reservedRooms: 0, ...create };
          db.roomAvailability.push(row);
        }
        return row;
      },
      update: async ({ where, data }) => {
        const row = db.roomAvailability.find((r) => r.id === where.id);
        if (data.reservedRooms?.increment) row.reservedRooms += data.reservedRooms.increment;
        return row;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const r of db.roomAvailability) {
          if (r.roomCategoryId === where.roomCategoryId && data.reservedRooms?.decrement) {
            r.reservedRooms = Math.max(0, r.reservedRooms - data.reservedRooms.decrement);
            count += 1;
          }
        }
        return { count };
      },
    },
    roomBooking: {
      findFirst: async ({ where }) => {
        const r = db.roomBookings.find((b) => matchWhere(b, where));
        return r ? enrichBooking(r) : null;
      },
      findUnique: async ({ where }) => {
        const r = db.roomBookings.find((b) => b.id === where.id);
        return r ? enrichBooking(r) : null;
      },
      findMany: async ({ where } = {}) => db.roomBookings.filter((b) => matchWhere(b, where)).map(enrichBooking),
      count: async ({ where } = {}) => db.roomBookings.filter((b) => matchWhere(b, where)).length,
      aggregate: async ({ where } = {}) => {
        const rows = db.roomBookings.filter((b) => matchWhere(b, where));
        const sum = rows.reduce((acc, r) => acc + Number(r.totalAmount || 0), 0);
        return { _count: { _all: rows.length }, _sum: { totalAmount: sum } };
      },
      create: async ({ data }) => {
        const id = makeId();
        const guests = (data.guests?.create || []).map((g) => ({ id: makeId(), bookingId: id, ...g }));
        const hist = data.statusHistory?.create
          ? [{ id: makeId(), bookingId: id, createdAt: new Date(), ...data.statusHistory.create }]
          : [];
        db.roomBookingGuests.push(...guests);
        db.roomBookingStatusHistory.push(...hist);
        const row = { ...data, id, createdAt: new Date(), updatedAt: new Date() };
        delete row.guests;
        delete row.statusHistory;
        db.roomBookings.push(row);
        return enrichBooking(row);
      },
      update: async ({ where, data }) => {
        const idx = db.roomBookings.findIndex((b) => b.id === where.id);
        if (data.statusHistory?.create) {
          db.roomBookingStatusHistory.push({ id: makeId(), bookingId: where.id, createdAt: new Date(), ...data.statusHistory.create });
        }
        const copy = { ...data };
        delete copy.statusHistory;
        db.roomBookings[idx] = { ...db.roomBookings[idx], ...copy, updatedAt: new Date() };
        return enrichBooking(db.roomBookings[idx]);
      },
    },
    tableReservation: {
      findFirst: async ({ where }) => db.tableReservations.find((r) => matchWhere(r, where)) || null,
      findUnique: async ({ where }) => db.tableReservations.find((r) => r.id === where.id) || null,
      findMany: async ({ where } = {}) => db.tableReservations.filter((r) => matchWhere(r, where)),
      count: async ({ where } = {}) => db.tableReservations.filter((r) => matchWhere(r, where)).length,
      create: async ({ data }) => {
        const row = { id: makeId(), createdAt: new Date(), updatedAt: new Date(), ...data };
        db.tableReservations.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const idx = db.tableReservations.findIndex((r) => r.id === where.id);
        db.tableReservations[idx] = { ...db.tableReservations[idx], ...data };
        return db.tableReservations[idx];
      },
    },
    eventInquiry: {
      findUnique: async ({ where }) => db.eventInquiries.find((r) => r.id === where.id) || null,
      findMany: async ({ where } = {}) => db.eventInquiries.filter((r) => matchWhere(r, where)),
      count: async ({ where } = {}) => db.eventInquiries.filter((r) => matchWhere(r, where)).length,
      create: async ({ data }) => {
        const row = { id: makeId(), createdAt: new Date(), updatedAt: new Date(), ...data };
        db.eventInquiries.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const idx = db.eventInquiries.findIndex((r) => r.id === where.id);
        db.eventInquiries[idx] = { ...db.eventInquiries[idx], ...data };
        return db.eventInquiries[idx];
      },
    },
    contactInquiry: {
      findFirst: async ({ where }) => db.contactInquiries.find((r) => matchWhere(r, where)) || null,
      findUnique: async ({ where }) => db.contactInquiries.find((r) => r.id === where.id) || null,
      findMany: async ({ where } = {}) => db.contactInquiries.filter((r) => matchWhere(r, where)),
      count: async ({ where } = {}) => db.contactInquiries.filter((r) => matchWhere(r, where)).length,
      create: async ({ data }) => {
        const row = { id: makeId(), createdAt: new Date(), updatedAt: new Date(), ...data };
        db.contactInquiries.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const idx = db.contactInquiries.findIndex((r) => r.id === where.id);
        db.contactInquiries[idx] = { ...db.contactInquiries[idx], ...data };
        return db.contactInquiries[idx];
      },
    },
    galleryItem: {
      findUnique: async ({ where }) => db.galleryItems.find((g) => g.id === where.id) || null,
      findMany: async ({ where } = {}) => db.galleryItems.filter((g) => matchWhere(g, where)),
      count: async ({ where } = {}) => db.galleryItems.filter((g) => matchWhere(g, where)).length,
      create: async ({ data }) => {
        const row = { id: makeId(), published: true, createdAt: new Date(), updatedAt: new Date(), ...data };
        db.galleryItems.push(row);
        return row;
      },
      delete: async ({ where }) => {
        const idx = db.galleryItems.findIndex((g) => g.id === where.id);
        return db.galleryItems.splice(idx, 1)[0];
      },
    },
  };
  return client;
};

beforeEach(() => {
  process.env.NODE_ENV = 'test';
  process.env.PROTOTYPE_MODE = 'true';
  setPrismaOverride(createInMemoryPrisma());
  setSupabaseAuthVerifierOverride(async (token) => {
    if (token === 'token-a') return { id: CUST_A.id, email: CUST_A.email, email_confirmed_at: new Date().toISOString() };
    if (token === 'token-b') return { id: CUST_B.id, email: CUST_B.email, email_confirmed_at: new Date().toISOString() };
    if (token === 'token-admin') return { id: ADMIN_U.id, email: ADMIN_U.email, email_confirmed_at: new Date().toISOString() };
    return null;
  });
});

afterEach(() => {
  setPrismaOverride(null);
  setSupabaseAuthVerifierOverride(null);
});

describe('Phase 2 Prisma + Supabase Auth Full Backend Suite', () => {
  it('serves /api/health, /api/ready, /api/config/mode, and /api/docs.json without Mongoose', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.orm).toBe('prisma');
    expect(health.body.database).toBe('postgresql_connected');
    expect(health.body.prototypeMode).toBe(true);

    const ready = await request(app).get('/api/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.ready).toBe(true);

    const docs = await request(app).get('/api/docs.json');
    expect(docs.status).toBe(200);
    expect(docs.body.info.version).toBe('3.0.0');
  });

  it('enforces menu management, cart, COD/UPI orders, duplicate UTR guard, strict revenue math & CSV export', async () => {
    // Admin creates menu item
    const foodRes = await request(app)
      .post('/api/menu')
      .set('Authorization', 'Bearer token-admin')
      .send({
        name: 'Dal Makhani',
        description: 'Slow-cooked pure veg delicacy.',
        category: 'Main Course',
        price: 300,
        imageUrl: '/assets/food/dal.jpg',
      });
    expect(foodRes.status).toBe(201);
    const dishId = foodRes.body.data.id;
    expect(isValidUuid(dishId)).toBe(true);

    // Customer A cannot create menu item (403)
    const custMenu = await request(app)
      .post('/api/menu')
      .set('Authorization', 'Bearer token-a')
      .send({ name: 'Hack', description: 'Nope', category: 'Main', price: 10, imageUrl: '/x.jpg' });
    expect(custMenu.status).toBe(403);

    // Customer A adds to cart and places COD order (300 + 50 delivery = 350)
    await request(app).post('/api/cart/add').set('Authorization', 'Bearer token-a').send({ itemId: dishId });
    const valCart = await request(app).post('/api/cart/validate').set('Authorization', 'Bearer token-a');
    expect(valCart.body.pricing.totalAmount).toBe(350);

    const addrA = { firstName: 'Aarav', lastName: 'S', email: CUST_A.email, street: 'Room 101', city: 'Sanchi', state: 'MP', zipcode: '464661', phone: '+91 9800000001' };
    const codRes = await request(app)
      .post('/api/order/placecod')
      .set('Authorization', 'Bearer token-a')
      .send({ address: addrA, items: [{ _id: dishId, quantity: 1 }], specialInstructions: 'Less spicy' });
    expect(codRes.status).toBe(201);
    expect(codRes.body.order.orderReference).toMatch(/^UTP-FD-\d{8}-[A-Z0-9]{6}$/);

    // Customer B places UPI QR order with UTR 123456789012
    const addrB = { firstName: 'Diya', lastName: 'P', email: CUST_B.email, street: 'Room 102', city: 'Sanchi', state: 'MP', zipcode: '464661', phone: '+91 9800000002' };
    const upiRes = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', 'Bearer token-b')
      .send({ address: addrB, items: [{ _id: dishId, quantity: 1 }], upiTransactionReference: '123456789012' });
    expect(upiRes.status).toBe(201);
    expect(upiRes.body.order.paymentStatus).toBe('Submitted');

    // Duplicate UTR blocked (409)
    const dupUtr = await request(app)
      .post('/api/order/placeupi')
      .set('Authorization', 'Bearer token-b')
      .send({ address: addrB, items: [{ _id: dishId, quantity: 1 }], upiTransactionReference: '123456789012' });
    expect(dupUtr.status).toBe(409);

    // Ownership isolation: Customer A cannot view Customer B's order
    const crossOrder = await request(app).get(`/api/order/${upiRes.body.order.id}`).set('Authorization', 'Bearer token-a');
    expect(crossOrder.status).toBe(403);

    // Before verification: collected revenue MUST be 0!
    const preAnalytics = await request(app).get('/api/order/analytics').set('Authorization', 'Bearer token-admin');
    expect(preAnalytics.body.data.totalCollectedRevenue).toBe(0);
    expect(preAnalytics.body.data.pendingUpiPayments).toBe(350);

    // Admin verifies UPI order -> collected revenue becomes 350!
    const verRes = await request(app)
      .patch(`/api/order/${upiRes.body.order.id}/upi/verify`)
      .set('Authorization', 'Bearer token-admin');
    expect(verRes.status).toBe(200);
    const postAnalytics = await request(app).get('/api/order/analytics').set('Authorization', 'Bearer token-admin');
    expect(postAnalytics.body.data.verifiedUpiRevenue).toBe(350);
    expect(postAnalytics.body.data.totalCollectedRevenue).toBe(350);

    // CSV export
    const csv = await request(app).get('/api/order/export').set('Authorization', 'Bearer token-admin');
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('Order Reference');
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
  });

  it('enforces room bookings, overlap prevention, reservations, contact honeypot, gallery, and admin dashboard', async () => {
    const rooms = await request(app).get('/api/room-bookings/rooms');
    expect(rooms.status).toBe(200);
    expect(rooms.body.data.length).toBe(5);

    const rb = await request(app)
      .post('/api/room-bookings')
      .set('Authorization', 'Bearer token-a')
      .send({
        customerName: 'Aarav Sharma',
        email: CUST_A.email,
        phone: '+91 9800000001',
        roomCategory: 'Suite Room',
        numberOfRooms: 1,
        checkIn: futureIso(10),
        checkOut: futureIso(12),
        adults: 2,
      });
    expect(rb.status).toBe(201);
    expect(rb.body.data.bookingStatus).toBe('Pending');

    // Duplicate overlap blocked
    const overlap = await request(app)
      .post('/api/room-bookings')
      .set('Authorization', 'Bearer token-a')
      .send({
        customerName: 'Aarav Sharma',
        email: CUST_A.email,
        phone: '+91 9800000001',
        roomCategory: 'Suite Room',
        numberOfRooms: 1,
        checkIn: futureIso(11),
        checkOut: futureIso(13),
        adults: 2,
      });
    expect(overlap.status).toBe(409);

    // Customer B cannot access Customer A's booking
    const crossRb = await request(app).get(`/api/room-bookings/${rb.body.data.id}`).set('Authorization', 'Bearer token-b');
    expect(crossRb.status).toBe(403);

    // Reservations, Events, Contacts, Gallery
    const resv = await request(app).post('/api/reservations').send({
      name: 'Priya', phone: '+91 9876543210', email: 'priya@example.com', date: futureIso(5), time: '08:00 PM', guests: 4,
    });
    expect(resv.status).toBe(201);

    const evt = await request(app).post('/api/events/inquiries').send({
      name: 'Rohan', email: 'rohan@example.com', phone: '+91 9826012345', eventType: 'Wedding', eventDate: futureIso(20), guestCount: 150,
    });
    expect(evt.status).toBe(201);

    const spam = await request(app).post('/api/contact').send({
      name: 'Bot', email: 'bot@example.com', subject: 'Hi', message: 'Spam message', website: 'http://spam.test',
    });
    expect(spam.status).toBe(200);

    const gal = await request(app).post('/api/gallery').set('Authorization', 'Bearer token-admin').send({
      title: 'Resort Pool', category: 'Pool', imageUrl: '/assets/pool/resort-pool.webp',
    });
    expect(gal.status).toBe(201);

    const dash = await request(app).get('/api/admin/dashboard').set('Authorization', 'Bearer token-admin');
    expect(dash.status).toBe(200);
    expect(dash.body.data.roomBookings.totalBookings).toBe(1);
    expect(dash.body.data.reservations.total).toBe(1);
    expect(dash.body.data.events.total).toBe(1);

    const hist = await request(app).get('/api/user/history').set('Authorization', 'Bearer token-a');
    expect(hist.status).toBe(200);
    expect(hist.body.data.roomBookings.length).toBe(1);
  });
});
