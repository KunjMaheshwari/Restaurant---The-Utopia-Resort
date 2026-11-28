import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDB } from '../config/db.js';
import { isPrototypeMode } from '../config/prototypeConfig.js';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import contactModel from '../models/contactModel.js';

const DEMO_FOODS = [
  {
    name: 'Paneer Tikka Masala',
    description: 'Chargrilled cottage cheese simmered in aromatic tomato-cashew gravy (Sample Dish).',
    price: 340,
    category: 'Pure Veg',
    image: '/assets/food/pure-veg-dish-1.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Chef Special'],
    available: true,
    featured: true,
  },
  {
    name: 'Dal Tadka Royal',
    description: 'Slow-simmered yellow lentils tempered with roasted cumin, garlic, and ghee.',
    price: 220,
    category: 'Pure Veg',
    image: '/assets/food/pure-veg-dish-2.jpg',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: true,
  },
  {
    name: 'Veg Hakka Noodles',
    description: 'Wok-tossed artisanal noodles with crisp seasonal garden vegetables.',
    price: 210,
    category: 'Noodles',
    image: '/assets/food/pure-veg-dish-3.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
  {
    name: 'Malai Kofta Heritage',
    description: 'Soft paneer-cashew dumplings in a delicately spiced saffron cream gravy.',
    price: 360,
    category: 'North Indian',
    image: '/assets/food/pure-veg-dish-1.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Chef Special'],
    available: true,
    featured: true,
  },
  {
    name: 'Tandoori Paneer Platter',
    description: 'Clay-oven roasted cottage cheese, bell peppers, and mint chutney.',
    price: 380,
    category: 'Tandoor',
    image: '/assets/food/pure-veg-dish-2.jpg',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
  {
    name: 'Royal Vegetarian Thali (Sample)',
    description: 'Curated heritage platter with seasonal sabzi, dal, pulao, breads, raita, and sweet.',
    price: 490,
    category: 'North Indian',
    image: '/assets/food/pure-veg-dish-3.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg', 'Signature'],
    available: true,
    featured: true,
  },
  {
    name: 'Garlic Butter Naan',
    description: 'Hand-stretched tandoori flatbread brushed with herb butter.',
    price: 85,
    category: 'Tandoor',
    image: '/assets/food/pure-veg-dish-2.jpg',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
  {
    name: 'Saffron Gulab Jamun',
    description: 'Warm khoya dumplings steeped in cardamom-saffron syrup.',
    price: 160,
    category: 'Desserts',
    image: '/assets/food/pure-veg-dish-1.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
  {
    name: 'Fresh Mint Lime Cooler',
    description: 'Chilled citrus cooler infused with garden mint leaves.',
    price: 120,
    category: 'Beverages',
    image: '/assets/food/pure-veg-dish-3.webp',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
  {
    name: 'Subz Dum Biryani',
    description: 'Fragrant basmati rice slow-cooked with vegetables and whole spices.',
    price: 290,
    category: 'North Indian',
    image: '/assets/food/pure-veg-dish-2.jpg',
    isVegetarian: true,
    dietaryTags: ['Pure Veg'],
    available: true,
    featured: false,
  },
];

const DEMO_CUSTOMERS = [
  { name: 'Aarav Demo Guest', email: 'aarav.demo@example.com', phone: '+91 00000 00001' },
  { name: 'Meera Demo Guest', email: 'meera.demo@example.com', phone: '+91 00000 00002' },
  { name: 'Rohan Demo Guest', email: 'rohan.demo@example.com', phone: '+91 00000 00003' },
];

export const seedPrototypeDataset = async ({
  adminEmail = process.env.DEMO_ADMIN_EMAIL || process.env.ADMIN_EMAIL || '',
  adminPassword = process.env.DEMO_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '',
  adminName = process.env.DEMO_ADMIN_NAME || 'Utopia Demo Administrator',
} = {}) => {
  if (!isPrototypeMode()) {
    throw new Error(
      'Refusing to seed synthetic demo data when PROTOTYPE_MODE=false. Prototype seeding is strictly restricted to demo environments.'
    );
  }

  // 1. Seed Menu Items (idempotent by name)
  for (const item of DEMO_FOODS) {
    await foodModel.updateOne({ name: item.name }, { $setOnInsert: item }, { upsert: true });
  }
  const seededFoods = await foodModel.find({ name: { $in: DEMO_FOODS.map((f) => f.name) } }).lean();
  const foodByName = new Map(seededFoods.map((f) => [f.name, f]));

  // 2. Seed Synthetic Customers (idempotent by email, random non-hardcoded password hash)
  const randomDemoPassHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
  for (const cust of DEMO_CUSTOMERS) {
    await userModel.updateOne(
      { email: cust.email },
      {
        $setOnInsert: {
          name: cust.name,
          email: cust.email,
          phone: cust.phone,
          password: randomDemoPassHash,
          role: 'customer',
          emailVerified: true,
          isActive: true,
        },
      },
      { upsert: true }
    );
  }
  const customers = await userModel.find({ email: { $in: DEMO_CUSTOMERS.map((c) => c.email) } }).lean();
  const custByEmail = new Map(customers.map((c) => [c.email, c]));

  // 3. Optional Demo Admin (only when env credentials provided — never hardcoded)
  let adminProvisioned = false;
  const normalizedAdminEmail = String(adminEmail).trim().toLowerCase();
  if (normalizedAdminEmail && String(adminPassword).length >= 8) {
    const adminHash = await bcrypt.hash(String(adminPassword), 12);
    await userModel.updateOne(
      { email: normalizedAdminEmail },
      {
        $set: {
          name: String(adminName).trim(),
          password: adminHash,
          role: 'admin',
          emailVerified: true,
          isActive: true,
        },
      },
      { upsert: true }
    );
    adminProvisioned = true;
  }

  // 4. Seed Sample Orders across lifecycle statuses (idempotent via userId + idempotencyKey)
  const paneer = foodByName.get('Paneer Tikka Masala');
  const dal = foodByName.get('Dal Tadka Royal');
  const thali = foodByName.get('Royal Vegetarian Thali (Sample)');
  const naan = foodByName.get('Garlic Butter Naan');
  const aarav = custByEmail.get('aarav.demo@example.com');
  const meera = custByEmail.get('meera.demo@example.com');
  const rohan = custByEmail.get('rohan.demo@example.com');

  const demoOrders = [
    {
      userId: aarav._id.toString(),
      idempotencyKey: 'demo-seed-order-001',
      items: [
        { _id: paneer._id.toString(), name: paneer.name, price: paneer.price, quantity: 2, lineTotal: paneer.price * 2, category: paneer.category, image: paneer.image, isVegetarian: true },
        { _id: naan._id.toString(), name: naan.name, price: naan.price, quantity: 4, lineTotal: naan.price * 4, category: naan.category, image: naan.image, isVegetarian: true },
      ],
      subtotal: 1020,
      deliveryCharge: 50,
      amount: 1070,
      status: 'Delivered',
      payment: true,
      paymentMethod: 'COD',
      paymentStatus: 'paid',
      address: { firstName: 'Aarav', lastName: 'Demo', email: aarav.email, street: 'Suite 101 (Sample)', city: 'Sanchi Region (Demo)', state: 'Madhya Pradesh', zipcode: '000000', country: 'India', phone: '+91 00000 00001' },
    },
    {
      userId: meera._id.toString(),
      idempotencyKey: 'demo-seed-order-002',
      items: [
        { _id: thali._id.toString(), name: thali.name, price: thali.price, quantity: 2, lineTotal: thali.price * 2, category: thali.category, image: thali.image, isVegetarian: true },
      ],
      subtotal: 980,
      deliveryCharge: 50,
      amount: 1030,
      status: 'Out for delivery',
      payment: false,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      address: { firstName: 'Meera', lastName: 'Demo', email: meera.email, street: 'Cottage 04 (Sample)', city: 'Sanchi Region (Demo)', state: 'Madhya Pradesh', zipcode: '000000', country: 'India', phone: '+91 00000 00002' },
    },
    {
      userId: rohan._id.toString(),
      idempotencyKey: 'demo-seed-order-003',
      items: [
        { _id: dal._id.toString(), name: dal.name, price: dal.price, quantity: 2, lineTotal: dal.price * 2, category: dal.category, image: dal.image, isVegetarian: true },
      ],
      subtotal: 440,
      deliveryCharge: 50,
      amount: 490,
      status: 'Food Processing',
      payment: false,
      paymentMethod: 'COD',
      paymentStatus: 'pending',
      address: { firstName: 'Rohan', lastName: 'Demo', email: rohan.email, street: 'Premier Room 208 (Sample)', city: 'Sanchi Region (Demo)', state: 'Madhya Pradesh', zipcode: '000000', country: 'India', phone: '+91 00000 00003' },
    },
    {
      userId: aarav._id.toString(),
      idempotencyKey: 'demo-seed-order-004',
      items: [
        { _id: dal._id.toString(), name: dal.name, price: dal.price, quantity: 1, lineTotal: dal.price, category: dal.category, image: dal.image, isVegetarian: true },
      ],
      subtotal: 220,
      deliveryCharge: 50,
      amount: 270,
      status: 'Cancelled',
      payment: false,
      paymentMethod: 'COD',
      paymentStatus: 'cancelled',
      cancellationReason: 'Demo cancelled sample order',
      address: { firstName: 'Aarav', lastName: 'Demo', email: aarav.email, street: 'Suite 101 (Sample)', city: 'Sanchi Region (Demo)', state: 'Madhya Pradesh', zipcode: '000000', country: 'India', phone: '+91 00000 00001' },
    },
  ];

  for (const ord of demoOrders) {
    await orderModel.updateOne(
      { userId: ord.userId, idempotencyKey: ord.idempotencyKey },
      { $setOnInsert: ord },
      { upsert: true }
    );
  }

  // 5. Seed Table Reservations (idempotent by email + date + time)
  const demoReservations = [
    { userId: aarav._id.toString(), name: 'Aarav Demo Guest', phone: '+91 00000 00001', email: aarav.email, date: '2027-01-20', time: '08:00 PM', guests: 4, specialRequests: 'Garden view seating (Sample)', status: 'confirmed' },
    { userId: meera._id.toString(), name: 'Meera Demo Guest', phone: '+91 00000 00002', email: meera.email, date: '2027-01-22', time: '07:30 PM', guests: 6, specialRequests: 'Family dinner celebration (Sample)', status: 'pending' },
    { userId: rohan._id.toString(), name: 'Rohan Demo Guest', phone: '+91 00000 00003', email: rohan.email, date: '2027-01-25', time: '01:30 PM', guests: 2, specialRequests: 'Pure Jain meal preference (Sample)', status: 'completed' },
  ];
  for (const resv of demoReservations) {
    await reservationModel.updateOne(
      { email: resv.email, date: resv.date, time: resv.time },
      { $setOnInsert: resv },
      { upsert: true }
    );
  }

  // 6. Seed Stay Inquiries (idempotent by email + roomCategory + checkIn + checkOut)
  const demoStays = [
    { userId: aarav._id.toString(), guestName: 'Aarav Demo Guest', email: aarav.email, phone: '+91 00000 00001', roomCategory: 'Suite Room', checkIn: '2027-02-10', checkOut: '2027-02-13', nights: 3, adults: 2, children: 1, specialRequests: 'Weekend heritage stay demo inquiry', status: 'pending' },
    { userId: meera._id.toString(), guestName: 'Meera Demo Guest', email: meera.email, phone: '+91 00000 00002', roomCategory: 'Premier Room', checkIn: '2027-02-18', checkOut: '2027-02-20', nights: 2, adults: 4, children: 0, specialRequests: 'Family trip demo inquiry', status: 'contacted' },
    { userId: rohan._id.toString(), guestName: 'Rohan Demo Guest', email: rohan.email, phone: '+91 00000 00003', roomCategory: 'Cottage Family Room', checkIn: '2027-03-01', checkOut: '2027-03-04', nights: 3, adults: 3, children: 2, specialRequests: 'Poolside cottage preference (Sample)', status: 'confirmed' },
  ];
  for (const stay of demoStays) {
    await stayInquiryModel.updateOne(
      { email: stay.email, roomCategory: stay.roomCategory, checkIn: stay.checkIn, checkOut: stay.checkOut },
      { $setOnInsert: stay },
      { upsert: true }
    );
  }

  // 7. Seed Wedding & Event Inquiries (idempotent by email + eventType + eventDate)
  const demoEvents = [
    { userId: meera._id.toString(), name: 'Meera Demo Guest', email: meera.email, phone: '+91 00000 00002', eventType: 'Royal / Mahal Wedding', eventDate: '2027-04-12', guestCount: 350, venuePreference: 'Mahal Banquet Hall & Main Lawn', budgetRange: 'Sample Budget Tier A', requirements: 'Two-day destination wedding demo inquiry', status: 'new' },
    { userId: rohan._id.toString(), name: 'Rohan Demo Guest', email: rohan.email, phone: '+91 00000 00003', eventType: 'Corporate Conference & Meeting', eventDate: '2027-04-20', guestCount: 80, venuePreference: 'Conference Hall', budgetRange: 'Sample Budget Tier B', requirements: 'Full-day conference with pure vegetarian lunch (Sample)', status: 'contacted' },
  ];
  for (const ev of demoEvents) {
    await eventInquiryModel.updateOne(
      { email: ev.email, eventType: ev.eventType, eventDate: ev.eventDate },
      { $setOnInsert: ev },
      { upsert: true }
    );
  }

  // 8. Seed Contact Desk Messages (idempotent by email + subject)
  const demoContacts = [
    { userId: aarav._id.toString(), name: 'Aarav Demo Guest', email: aarav.email, phone: '+91 00000 00001', subject: 'Sample Airport Transfer Inquiry', message: 'Demonstration message asking about airport transfer options for a weekend stay.', status: 'new' },
    { userId: meera._id.toString(), name: 'Meera Demo Guest', email: meera.email, phone: '+91 00000 00002', subject: 'Sample Group Dining Question', message: 'Demonstration inquiry about pure vegetarian banquet menus for 40 guests.', status: 'resolved' },
  ];
  for (const c of demoContacts) {
    await contactModel.updateOne(
      { email: c.email, subject: c.subject },
      { $setOnInsert: c },
      { upsert: true }
    );
  }

  return {
    foods: await foodModel.countDocuments({}),
    customers: await userModel.countDocuments({ role: 'customer' }),
    orders: await orderModel.countDocuments({}),
    reservations: await reservationModel.countDocuments({}),
    stayInquiries: await stayInquiryModel.countDocuments({}),
    eventInquiries: await eventInquiryModel.countDocuments({}),
    contacts: await contactModel.countDocuments({}),
    adminProvisioned,
  };
};

// Direct CLI execution: `npm run seed:demo`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  connectDB()
    .then(() => seedPrototypeDataset())
    .then(async (summary) => {
      console.log('[PrototypeSeed] Synthetic demo dataset ready:', JSON.stringify(summary));
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error('[PrototypeSeed] Failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
