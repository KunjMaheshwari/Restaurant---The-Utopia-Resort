import crypto from 'crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import contactModel from '../models/contactModel.js';

export const FIVE_RECORD_TAG = '[E2E-5REC]';

export const FIVE_SYNTHETIC_CUSTOMERS = [
  {
    key: 'cust-1',
    name: 'Aarav Sharma',
    email: 'aarav.test1@example.com',
    phone: '+919000000001',
    emailVerified: true,
    authProvider: 'hybrid',
  },
  {
    key: 'cust-2',
    name: 'Riya Verma',
    email: 'riya.test2@example.com',
    phone: '+919000000002',
    emailVerified: true,
    authProvider: 'email_otp',
  },
  {
    key: 'cust-3',
    name: 'Kabir Patel',
    email: 'kabir.test3@example.com',
    phone: '+919000000003',
    emailVerified: true,
    authProvider: 'password',
  },
  {
    key: 'cust-4',
    name: 'Meera Singh',
    email: 'meera.test4@example.com',
    phone: '+919000000004',
    emailVerified: true,
    authProvider: 'email_otp',
  },
  {
    key: 'cust-5',
    name: 'Arjun Mehta',
    email: 'arjun.test5@example.com',
    phone: '+919000000005',
    emailVerified: false,
    authProvider: 'password',
  },
];

export const FIVE_SYNTHETIC_FOODS = [
  {
    name: 'Sanchi Heritage Paneer Lababdar [E2E-5REC]',
    description: `${FIVE_RECORD_TAG} Silky tomato-cashew reduction with chargrilled cottage cheese cubes.`,
    price: 350,
    category: 'Pure Veg',
    image: '/assets/food/pure-veg-dish-1.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Chef Special'],
    available: true,
    featured: true,
  },
  {
    name: 'Mahal Dal Bukhara [E2E-5REC]',
    description: `${FIVE_RECORD_TAG} Slow-simmered black lentils finished with white butter and roasted cumin.`,
    price: 260,
    category: 'North Indian',
    image: '/assets/food/pure-veg-dish-2.jpg',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
  {
    name: 'Saffron Vegetable Seekh Platter [E2E-5REC]',
    description: `${FIVE_RECORD_TAG} Clay-oven roasted minced garden vegetable skewers with mint chutney.`,
    price: 390,
    category: 'Tandoor',
    image: '/assets/food/pure-veg-dish-4.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Tandoor'],
    available: true,
    featured: true,
  },
  {
    name: 'Schezwan Lotus Stem Noodles [E2E-5REC]',
    description: `${FIVE_RECORD_TAG} Wok-tossed artisanal noodles with crisp lotus stem and bell peppers.`,
    price: 240,
    category: 'Noodles',
    image: '/assets/food/pure-veg-dish-3.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Spicy'],
    available: true,
    featured: false,
  },
  {
    name: 'Royal Rose Rasmalai [E2E-5REC]',
    description: `${FIVE_RECORD_TAG} Chilled saffron-pistachio milk delicacy infused with Kannauj rosewater.`,
    price: 190,
    category: 'Deserts',
    image: '/assets/food/pure-veg-dish-1.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Seasonal'],
    available: false, // Intentionally unavailable to test unavailable item guard
    featured: false,
  },
];

/**
 * Strict database isolation guard: refuses to run against production or non-test databases.
 */
export const assertIsolatedTestDatabase = () => {
  const conn = mongoose.connection;
  if (conn.readyState !== 1) {
    throw new Error('MongoDB connection is not active.');
  }
  const dbName = String(conn.name || '');
  const host = String(conn.host || '');
  const isLocalMemoryOrTestDb =
    dbName === 'utopia_resort_e2e_test' ||
    dbName.endsWith('_test') ||
    ((host === '127.0.0.1' || host === 'localhost') && process.env.NODE_ENV === 'test');

  if (!isLocalMemoryOrTestDb) {
    throw new Error(
      `[DB-ISOLATION-GUARD] Refusing to execute test seeder/cleanup against non-test database "${dbName}" on host "${host}". Use a dedicated *_test database (e.g. utopia_resort_e2e_test).`
    );
  }
};

/**
 * Idempotently seeds FIVE distinct synthetic records for every major entity:
 * - 5 Customers
 * - 5 Pure-Veg Menu Items (4 available, 1 unavailable)
 * - 5 Core Orders (COD pending, COD delivered, UPI submitted, UPI rejected, UPI verified)
 * - 2 Additional UPI Orders so all 5 UPI submission variations are represented (total 5 UPI records)
 * - 5 Table Reservations (distinct dates, times, guest counts, statuses)
 * - 5 Stay Inquiries (all 5 room categories, distinct dates, guest counts, statuses)
 * - 5 Wedding/Event Inquiries (5 distinct event types, guest counts, dates, statuses)
 * - 5 Contact Messages (5 distinct subjects, messages, statuses)
 */
export const seedFiveRecordSuite = async () => {
  assertIsolatedTestDatabase();

  // 1. Five Synthetic Customers (no hardcoded plaintext password in source control)
  const runtimePassHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
  for (const c of FIVE_SYNTHETIC_CUSTOMERS) {
    await userModel.updateOne(
      { email: c.email },
      {
        $setOnInsert: {
          name: c.name,
          email: c.email,
          phone: c.phone,
          password: c.authProvider === 'email_otp' ? null : runtimePassHash,
          authProvider: c.authProvider,
          role: 'customer',
          emailVerified: c.emailVerified,
          isActive: true,
          address: {
            street: `${FIVE_RECORD_TAG} Heritage Suite`,
            city: 'Sanchi',
            state: 'Madhya Pradesh',
            zipcode: '464661',
            country: 'India',
          },
        },
      },
      { upsert: true }
    );
  }

  const customerDocs = await userModel
    .find({ email: { $in: FIVE_SYNTHETIC_CUSTOMERS.map((c) => c.email) } })
    .lean();
  const custByEmail = new Map(customerDocs.map((u) => [u.email, u]));

  // 2. Five Synthetic Vegetarian Menu Items
  for (const f of FIVE_SYNTHETIC_FOODS) {
    await foodModel.updateOne({ name: f.name }, { $setOnInsert: f }, { upsert: true });
  }
  const foodDocs = await foodModel
    .find({ name: { $in: FIVE_SYNTHETIC_FOODS.map((f) => f.name) } })
    .lean();
  const foodByName = new Map(foodDocs.map((f) => [f.name, f]));

  const f1 = foodByName.get(FIVE_SYNTHETIC_FOODS[0].name);
  const f2 = foodByName.get(FIVE_SYNTHETIC_FOODS[1].name);
  const f3 = foodByName.get(FIVE_SYNTHETIC_FOODS[2].name);
  const f4 = foodByName.get(FIVE_SYNTHETIC_FOODS[3].name);

  const c1 = custByEmail.get('aarav.test1@example.com');
  const c2 = custByEmail.get('riya.test2@example.com');
  const c3 = custByEmail.get('kabir.test3@example.com');
  const c4 = custByEmail.get('meera.test4@example.com');
  const c5 = custByEmail.get('arjun.test5@example.com');

  const now = new Date();

  // 3. Five Core Orders + Two Additional UPI Variations (5 total UPI submissions across all states)
  const ordersSpec = [
    // Order 1: COD order, pending / Food Processing (Aarav)
    {
      userId: c1._id.toString(),
      idempotencyKey: 'e2e-5rec-order-1-cod-pending',
      items: [
        {
          _id: f1._id.toString(),
          name: f1.name,
          price: f1.price,
          quantity: 2,
          lineTotal: 700,
          category: f1.category,
          image: f1.image,
          isVegetarian: true,
        },
      ],
      subtotal: 700,
      deliveryCharge: 50,
      amount: 750,
      status: 'Food Processing',
      payment: false,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      address: {
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: c1.email,
        street: `${FIVE_RECORD_TAG} Suite 101`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c1.phone,
      },
    },
    // Order 2: COD order, Delivered & Paid (Riya)
    {
      userId: c2._id.toString(),
      idempotencyKey: 'e2e-5rec-order-2-cod-delivered',
      items: [
        {
          _id: f2._id.toString(),
          name: f2.name,
          price: f2.price,
          quantity: 2,
          lineTotal: 520,
          category: f2.category,
          image: f2.image,
          isVegetarian: true,
        },
      ],
      subtotal: 520,
      deliveryCharge: 50,
      amount: 570,
      status: 'Delivered',
      payment: true,
      paymentMethod: 'COD',
      paymentStatus: 'paid',
      address: {
        firstName: 'Riya',
        lastName: 'Verma',
        email: c2.email,
        street: `${FIVE_RECORD_TAG} Premier Room 204`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c2.phone,
      },
    },
    // Order 3 (UPI #1): UPI_QR order, payment submitted awaiting admin verification (Kabir)
    {
      userId: c3._id.toString(),
      idempotencyKey: 'e2e-5rec-order-3-upi-submitted',
      items: [
        {
          _id: f3._id.toString(),
          name: f3.name,
          price: f3.price,
          quantity: 1,
          lineTotal: 390,
          category: f3.category,
          image: f3.image,
          isVegetarian: true,
        },
      ],
      subtotal: 390,
      deliveryCharge: 50,
      amount: 440,
      status: 'Food Processing',
      payment: false,
      paymentMethod: 'UPI_QR',
      paymentStatus: 'submitted',
      upiTransactionReference: '500000000001',
      paymentSubmittedAt: now,
      address: {
        firstName: 'Kabir',
        lastName: 'Patel',
        email: c3.email,
        street: `${FIVE_RECORD_TAG} Cottage 03`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c3.phone,
      },
    },
    // Order 4 (UPI #2): UPI_QR order, payment rejected with mandatory reason (Meera)
    {
      userId: c4._id.toString(),
      idempotencyKey: 'e2e-5rec-order-4-upi-rejected',
      items: [
        {
          _id: f4._id.toString(),
          name: f4.name,
          price: f4.price,
          quantity: 2,
          lineTotal: 480,
          category: f4.category,
          image: f4.image,
          isVegetarian: true,
        },
      ],
      subtotal: 480,
      deliveryCharge: 50,
      amount: 530,
      status: 'Food Processing',
      payment: false,
      paymentMethod: 'UPI_QR',
      paymentStatus: 'rejected',
      upiTransactionReference: '500000000002',
      paymentSubmittedAt: now,
      paymentVerifiedAt: now,
      paymentVerifiedByEmail: 'qa-admin@theutopiaresort.example.com',
      paymentRejectionReason: `${FIVE_RECORD_TAG} Synthetic test rejection: UTR not matched in demo ledger`,
      address: {
        firstName: 'Meera',
        lastName: 'Singh',
        email: c4.email,
        street: `${FIVE_RECORD_TAG} Deluxe Room 112`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c4.phone,
      },
    },
    // Order 5 (UPI #3): UPI_QR order, payment verified via test-only audit stamp (Arjun)
    {
      userId: c5._id.toString(),
      idempotencyKey: 'e2e-5rec-order-5-upi-verified',
      items: [
        {
          _id: f1._id.toString(),
          name: f1.name,
          price: f1.price,
          quantity: 1,
          lineTotal: 350,
          category: f1.category,
          image: f1.image,
          isVegetarian: true,
        },
        {
          _id: f2._id.toString(),
          name: f2.name,
          price: f2.price,
          quantity: 1,
          lineTotal: 260,
          category: f2.category,
          image: f2.image,
          isVegetarian: true,
        },
      ],
      subtotal: 610,
      deliveryCharge: 50,
      amount: 660,
      status: 'Out for delivery',
      payment: true,
      paymentMethod: 'UPI_QR',
      paymentStatus: 'verified',
      upiTransactionReference: '500000000003',
      paymentSubmittedAt: now,
      paymentVerifiedAt: now,
      paymentVerifiedByEmail: 'qa-admin@theutopiaresort.example.com',
      address: {
        firstName: 'Arjun',
        lastName: 'Mehta',
        email: c5.email,
        street: `${FIVE_RECORD_TAG} Interconnected Room 305`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c5.phone,
      },
    },
    // Additional UPI #4 (pending UTR) & UPI #5 (verified Delivered) so UPI entity itself has 5 distinct records
    {
      userId: c1._id.toString(),
      idempotencyKey: 'e2e-5rec-order-6-upi-pending-utr',
      items: [
        {
          _id: f4._id.toString(),
          name: f4.name,
          price: f4.price,
          quantity: 1,
          lineTotal: 240,
          category: f4.category,
          image: f4.image,
          isVegetarian: true,
        },
      ],
      subtotal: 240,
      deliveryCharge: 50,
      amount: 290,
      status: 'Food Processing',
      payment: false,
      paymentMethod: 'UPI_QR',
      paymentStatus: 'pending',
      upiTransactionReference: '',
      address: {
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: c1.email,
        street: `${FIVE_RECORD_TAG} Suite 101`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c1.phone,
      },
    },
    {
      userId: c2._id.toString(),
      idempotencyKey: 'e2e-5rec-order-7-upi-delivered-verified',
      items: [
        {
          _id: f3._id.toString(),
          name: f3.name,
          price: f3.price,
          quantity: 2,
          lineTotal: 780,
          category: f3.category,
          image: f3.image,
          isVegetarian: true,
        },
      ],
      subtotal: 780,
      deliveryCharge: 50,
      amount: 830,
      status: 'Delivered',
      payment: true,
      paymentMethod: 'UPI_QR',
      paymentStatus: 'verified',
      upiTransactionReference: '500000000005',
      paymentSubmittedAt: now,
      paymentVerifiedAt: now,
      paymentVerifiedByEmail: 'qa-admin@theutopiaresort.example.com',
      address: {
        firstName: 'Riya',
        lastName: 'Verma',
        email: c2.email,
        street: `${FIVE_RECORD_TAG} Premier Room 204`,
        city: 'Sanchi',
        state: 'Madhya Pradesh',
        zipcode: '464661',
        country: 'India',
        phone: c2.phone,
      },
    },
  ];

  for (const ord of ordersSpec) {
    await orderModel.updateOne(
      { userId: ord.userId, idempotencyKey: ord.idempotencyKey },
      { $setOnInsert: ord },
      { upsert: true }
    );
  }

  // 4. Five Table Reservations (distinct dates, times, guest counts, statuses)
  const reservationsSpec = [
    {
      userId: c1._id.toString(),
      name: c1.name,
      email: c1.email,
      phone: c1.phone,
      date: '2027-03-10',
      time: '19:00',
      guests: 2,
      status: 'pending',
      specialRequests: `${FIVE_RECORD_TAG} Window table near courtyard`,
    },
    {
      userId: c2._id.toString(),
      name: c2.name,
      email: c2.email,
      phone: c2.phone,
      date: '2027-03-12',
      time: '20:00',
      guests: 4,
      status: 'confirmed',
      specialRequests: `${FIVE_RECORD_TAG} Pure Jain preparation requested`,
    },
    {
      userId: c3._id.toString(),
      name: c3.name,
      email: c3.email,
      phone: c3.phone,
      date: '2027-03-15',
      time: '13:30',
      guests: 6,
      status: 'rejected',
      specialRequests: `${FIVE_RECORD_TAG} Private dining enclave lunch`,
    },
    {
      userId: c4._id.toString(),
      name: c4.name,
      email: c4.email,
      phone: c4.phone,
      date: '2027-03-18',
      time: '20:30',
      guests: 8,
      status: 'cancelled',
      specialRequests: `${FIVE_RECORD_TAG} Family birthday dinner`,
    },
    {
      userId: c5._id.toString(),
      name: c5.name,
      email: c5.email,
      phone: c5.phone,
      date: '2027-03-20',
      time: '19:30',
      guests: 10,
      status: 'completed',
      specialRequests: `${FIVE_RECORD_TAG} Group heritage thali tasting`,
    },
  ];

  for (const r of reservationsSpec) {
    await reservationModel.updateOne(
      { email: r.email, date: r.date, time: r.time },
      { $setOnInsert: r },
      { upsert: true }
    );
  }

  // 5. Five Stay Inquiries (all 5 room categories, distinct dates, guest counts, statuses)
  const staysSpec = [
    {
      userId: c1._id.toString(),
      guestName: c1.name,
      email: c1.email,
      phone: c1.phone,
      roomCategory: 'Suite Room',
      checkIn: '2027-04-02',
      checkOut: '2027-04-05',
      nights: 3,
      adults: 2,
      children: 0,
      status: 'pending',
      specialRequests: `${FIVE_RECORD_TAG} Early check-in inquiry`,
    },
    {
      userId: c2._id.toString(),
      guestName: c2.name,
      email: c2.email,
      phone: c2.phone,
      roomCategory: 'Premier Room',
      checkIn: '2027-04-08',
      checkOut: '2027-04-10',
      nights: 2,
      adults: 3,
      children: 1,
      status: 'contacted',
      specialRequests: `${FIVE_RECORD_TAG} Garden facing preference`,
    },
    {
      userId: c3._id.toString(),
      guestName: c3.name,
      email: c3.email,
      phone: c3.phone,
      roomCategory: 'Cottage Family Room',
      checkIn: '2027-04-14',
      checkOut: '2027-04-18',
      nights: 4,
      adults: 4,
      children: 2,
      status: 'confirmed',
      specialRequests: `${FIVE_RECORD_TAG} Poolside family getaway`,
    },
    {
      userId: c4._id.toString(),
      guestName: c4.name,
      email: c4.email,
      phone: c4.phone,
      roomCategory: 'Deluxe Room',
      checkIn: '2027-04-21',
      checkOut: '2027-04-22',
      nights: 1,
      adults: 1,
      children: 0,
      status: 'cancelled',
      specialRequests: `${FIVE_RECORD_TAG} Solo heritage stopover`,
    },
    {
      userId: c5._id.toString(),
      guestName: c5.name,
      email: c5.email,
      phone: c5.phone,
      roomCategory: 'Interconnected Room',
      checkIn: '2027-04-25',
      checkOut: '2027-04-28',
      nights: 3,
      adults: 4,
      children: 3,
      status: 'pending',
      specialRequests: `${FIVE_RECORD_TAG} Extended family Sanchi Stupa tour`,
    },
  ];

  for (const s of staysSpec) {
    await stayInquiryModel.updateOne(
      { email: s.email, roomCategory: s.roomCategory, checkIn: s.checkIn, checkOut: s.checkOut },
      { $setOnInsert: s },
      { upsert: true }
    );
  }

  // 6. Five Wedding / Event Inquiries (distinct event types, guest counts, dates, statuses)
  const eventsSpec = [
    {
      userId: c1._id.toString(),
      name: c1.name,
      email: c1.email,
      phone: c1.phone,
      eventType: 'Royal / Mahal Wedding',
      eventDate: '2027-05-05',
      guestCount: 420,
      venuePreference: 'Mahal Facade & Grand Lawn',
      budgetRange: 'Sample Tier Platinum',
      requirements: `${FIVE_RECORD_TAG} Two-day destination wedding with pure-veg royal banquet`,
      status: 'new',
    },
    {
      userId: c2._id.toString(),
      name: c2.name,
      email: c2.email,
      phone: c2.phone,
      eventType: 'Wedding Reception & Banquet',
      eventDate: '2027-05-12',
      guestCount: 250,
      venuePreference: 'Chandelier Banquet Hall',
      budgetRange: 'Sample Tier Gold',
      requirements: `${FIVE_RECORD_TAG} Evening reception dinner and stage floral decor`,
      status: 'contacted',
    },
    {
      userId: c3._id.toString(),
      name: c3.name,
      email: c3.email,
      phone: c3.phone,
      eventType: 'Anniversary / Social Celebration',
      eventDate: '2027-05-18',
      guestCount: 75,
      venuePreference: 'Courtyard Lawn',
      budgetRange: 'Sample Tier Silver',
      requirements: `${FIVE_RECORD_TAG} Silver jubilee celebration dinner`,
      status: 'confirmed',
    },
    {
      userId: c4._id.toString(),
      name: c4.name,
      email: c4.email,
      phone: c4.phone,
      eventType: 'Corporate Conference & Meeting',
      eventDate: '2027-05-22',
      guestCount: 60,
      venuePreference: 'Executive Conference Hall',
      budgetRange: 'Sample Tier Corporate',
      requirements: `${FIVE_RECORD_TAG} Projector setup, hi-tea, and pure-veg lunch buffet`,
      status: 'archived',
    },
    {
      userId: c5._id.toString(),
      name: c5.name,
      email: c5.email,
      phone: c5.phone,
      eventType: 'Poolside Haldi & Mehendi',
      eventDate: '2027-05-28',
      guestCount: 150,
      venuePreference: 'Turquoise Poolside Deck',
      budgetRange: 'Sample Tier Custom',
      requirements: `${FIVE_RECORD_TAG} Daytime marigold floral swing and live chaat counter`,
      status: 'new',
    },
  ];

  for (const ev of eventsSpec) {
    await eventInquiryModel.updateOne(
      { email: ev.email, eventType: ev.eventType, eventDate: ev.eventDate },
      { $setOnInsert: ev },
      { upsert: true }
    );
  }

  // 7. Five Contact Messages (distinct subjects, content, statuses)
  const contactsSpec = [
    {
      userId: c1._id.toString(),
      name: c1.name,
      email: c1.email,
      phone: c1.phone,
      subject: `${FIVE_RECORD_TAG} Bhopal Airport Pickup Schedule`,
      message: 'Could your concierge share sample pickup timings from Raja Bhoj Airport for two guests?',
      status: 'new',
    },
    {
      userId: c2._id.toString(),
      name: c2.name,
      email: c2.email,
      phone: c2.phone,
      subject: `${FIVE_RECORD_TAG} Jain & Satvik Dining Options`,
      message: 'We are visiting Sanchi Stupa next month and would like details on onion-garlic-free dishes.',
      status: 'in_progress',
    },
    {
      userId: c3._id.toString(),
      name: c3.name,
      email: c3.email,
      phone: c3.phone,
      subject: `${FIVE_RECORD_TAG} Swimming Pool Timings for Families`,
      message: 'Please let us know the morning and evening family swimming pool hours for cottage guests.',
      status: 'resolved',
    },
    {
      userId: c4._id.toString(),
      name: c4.name,
      email: c4.email,
      phone: c4.phone,
      subject: `${FIVE_RECORD_TAG} Pre-Wedding Photography Inquiry`,
      message: 'Is daytime heritage courtyard access available for a pre-wedding photoshoot inquiry?',
      status: 'new',
    },
    {
      userId: c5._id.toString(),
      name: c5.name,
      email: c5.email,
      phone: c5.phone,
      subject: `${FIVE_RECORD_TAG} Unsolicited Promotional Sample`,
      message: 'Synthetic sample spam entry to verify admin spam status filtering in Contact Desk.',
      status: 'spam',
    },
  ];

  for (const cm of contactsSpec) {
    await contactModel.updateOne(
      { email: cm.email, subject: cm.subject },
      { $setOnInsert: cm },
      { upsert: true }
    );
  }

  return getFiveRecordCounts();
};

/**
 * Counts only the records belonging to this deterministic five-record test suite.
 */
export const getFiveRecordCounts = async () => {
  const emails = FIVE_SYNTHETIC_CUSTOMERS.map((c) => c.email);
  const foodNames = FIVE_SYNTHETIC_FOODS.map((f) => f.name);

  const [customers, foods, orders, upiOrders, reservations, stayInquiries, eventInquiries, contacts] =
    await Promise.all([
      userModel.countDocuments({ email: { $in: emails } }),
      foodModel.countDocuments({ name: { $in: foodNames } }),
      orderModel.countDocuments({ idempotencyKey: /^e2e-5rec-order-/ }),
      orderModel.countDocuments({ idempotencyKey: /^e2e-5rec-order-/, paymentMethod: 'UPI_QR' }),
      reservationModel.countDocuments({ specialRequests: { $regex: '\\[E2E-5REC\\]' } }),
      stayInquiryModel.countDocuments({ specialRequests: { $regex: '\\[E2E-5REC\\]' } }),
      eventInquiryModel.countDocuments({ requirements: { $regex: '\\[E2E-5REC\\]' } }),
      contactModel.countDocuments({ subject: { $regex: '\\[E2E-5REC\\]' } }),
    ]);

  return {
    customers,
    foods,
    orders,
    upiOrders,
    reservations,
    stayInquiries,
    eventInquiries,
    contacts,
  };
};

/**
 * Safely deletes ONLY the deterministic records created by `seedFiveRecordSuite`.
 * Never touches any unrelated documents.
 */
export const cleanupFiveRecordSuite = async () => {
  assertIsolatedTestDatabase();

  const emails = FIVE_SYNTHETIC_CUSTOMERS.map((c) => c.email);
  const foodNames = FIVE_SYNTHETIC_FOODS.map((f) => f.name);

  const [ordersDel, resvDel, staysDel, eventsDel, contactsDel, foodsDel, usersDel] =
    await Promise.all([
      orderModel.deleteMany({ idempotencyKey: /^e2e-5rec-order-/ }),
      reservationModel.deleteMany({ specialRequests: { $regex: '\\[E2E-5REC\\]' } }),
      stayInquiryModel.deleteMany({ specialRequests: { $regex: '\\[E2E-5REC\\]' } }),
      eventInquiryModel.deleteMany({ requirements: { $regex: '\\[E2E-5REC\\]' } }),
      contactModel.deleteMany({ subject: { $regex: '\\[E2E-5REC\\]' } }),
      foodModel.deleteMany({ name: { $in: foodNames } }),
      userModel.deleteMany({ email: { $in: emails } }),
    ]);

  return {
    deleted: {
      customers: usersDel.deletedCount,
      foods: foodsDel.deletedCount,
      orders: ordersDel.deletedCount,
      reservations: resvDel.deletedCount,
      stayInquiries: staysDel.deletedCount,
      eventInquiries: eventsDel.deletedCount,
      contacts: contactsDel.deletedCount,
    },
  };
};

// Optional CLI runner strictly against an explicit *_test MongoDB URI
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const targetUri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/utopia_resort_e2e_test';
  const isCleanup = process.argv.includes('--cleanup');

  mongoose
    .connect(targetUri)
    .then(() => (isCleanup ? cleanupFiveRecordSuite() : seedFiveRecordSuite()))
    .then(async (summary) => {
      console.log(
        isCleanup ? '[FiveRecordSeeder] Cleaned up:' : '[FiveRecordSeeder] Seeded:',
        JSON.stringify(summary)
      );
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error('[FiveRecordSeeder] Aborted:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
