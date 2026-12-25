import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { PrismaClient } from '@prisma/client';
import userModel from '../models/userModel.js';
import foodModel from '../models/foodModel.js';
import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import contactModel from '../models/contactModel.js';
import galleryModel from '../models/galleryModel.js';
import {
  Room,
  RoomBooking,
  RoomBookingGuest,
  RoomBookingStatusHistory,
} from '../src/modules/roomBookings/roomBooking.model.js';
import {
  deterministicUuid,
  mapBookingStatus,
  mapOrderStatus,
  mapPaymentMethod,
  mapPaymentStatus,
} from '../src/utils/migrationMapper.js';

const IS_EXECUTE = process.argv.includes('--execute');
const MODE = IS_EXECUTE ? 'execute' : 'dry-run';

const slugify = (str) =>
  String(str || 'general')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';

const toDecimalString = (value) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n >= 0 ? n.toFixed(2) : '0.00';
};

const run = async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is required to read source MongoDB records.');
    process.exit(1);
  }
  if (IS_EXECUTE && !process.env.DATABASE_URL) {
    console.error('DATABASE_URL is required when running with --execute.');
    process.exit(1);
  }

  console.log(`[Migration] Starting MongoDB -> Supabase PostgreSQL migration (mode=${MODE}).`);
  console.log('[Migration] Safety guarantee: MongoDB is read-only; zero source records will be modified or deleted.');

  await mongoose.connect(mongoUri, { dbName: process.env.MONGODB_DB_NAME || undefined });
  const prisma = IS_EXECUTE ? new PrismaClient() : null;

  const report = {
    mode: MODE,
    startedAt: new Date().toISOString(),
    entities: {},
    warnings: [],
    errors: [],
  };

  const track = (entity) => {
    if (!report.entities[entity]) {
      report.entities[entity] = { sourceCount: 0, migrated: 0, skippedDuplicate: 0, failed: 0 };
    }
    return report.entities[entity];
  };

  try {
    // 1. Users -> user_profiles (+ admin_users for role === 'admin') — NO passwords/OTPs copied!
    const users = await userModel.find({}).lean();
    const userStats = track('user_profiles');
    userStats.sourceCount = users.length;
    const seenEmails = new Set();

    for (const u of users) {
      const email = String(u.email || '').trim().toLowerCase();
      if (!email || seenEmails.has(email)) {
        userStats.skippedDuplicate += 1;
        continue;
      }
      seenEmails.add(email);
      const profileId = deterministicUuid('user', u._id);

      if (IS_EXECUTE) {
        try {
          await prisma.userProfile.upsert({
            where: { legacyMongoId: String(u._id) },
            create: {
              id: profileId,
              legacyMongoId: String(u._id),
              fullName: String(u.name || 'Guest').slice(0, 100),
              email,
              phone: String(u.phone || '').slice(0, 24),
              street: String(u.address?.street || '').slice(0, 200),
              city: String(u.address?.city || '').slice(0, 80),
              state: String(u.address?.state || '').slice(0, 80),
              zipcode: String(u.address?.zipcode || '').slice(0, 20),
              country: String(u.address?.country || 'India').slice(0, 80),
              isActive: u.isActive !== false,
              emailVerified: Boolean(u.emailVerified),
              cartJson: u.cartData || {},
              lastLoginAt: u.lastLoginAt || null,
            },
            update: {
              emailVerified: Boolean(u.emailVerified),
              isActive: u.isActive !== false,
            },
          });
          if (u.role === 'admin') {
            await prisma.adminUser.upsert({
              where: { email },
              create: {
                profileId,
                email,
                displayName: String(u.name || 'Admin').slice(0, 100),
                role: 'admin',
                isActive: u.isActive !== false,
                provisionedBy: 'migration',
              },
              update: {},
            });
          }
          userStats.migrated += 1;
        } catch (err) {
          userStats.failed += 1;
          report.errors.push({ entity: 'user_profiles', legacyId: String(u._id), error: err.message });
        }
      } else {
        userStats.migrated += 1;
      }
    }

    // 2. Food categories & items
    const foods = await foodModel.find({}).lean();
    const foodStats = track('food_items');
    foodStats.sourceCount = foods.length;
    const categoryIds = new Map();

    for (const f of foods) {
      const catName = String(f.category || 'Uncategorized').trim();
      const catSlug = slugify(catName);
      if (!categoryIds.has(catSlug)) {
        const catId = deterministicUuid('food_category', catSlug);
        categoryIds.set(catSlug, catId);
        if (IS_EXECUTE) {
          await prisma.foodCategory.upsert({
            where: { slug: catSlug },
            create: { id: catId, slug: catSlug, name: catName.slice(0, 80) },
            update: {},
          });
        }
      }
      if (IS_EXECUTE) {
        try {
          await prisma.foodItem.upsert({
            where: { legacyMongoId: String(f._id) },
            create: {
              id: deterministicUuid('food', f._id),
              legacyMongoId: String(f._id),
              categoryId: categoryIds.get(catSlug),
              name: String(f.name || 'Dish').slice(0, 120),
              description: String(f.description || '').slice(0, 600),
              price: toDecimalString(f.price),
              imageUrl: String(f.image || '').slice(0, 500),
              isVegetarian: f.isVegetarian !== false,
              dietaryTags: Array.isArray(f.dietaryTags) ? f.dietaryTags : ['Pure Veg'],
              available: f.available !== false,
              featured: Boolean(f.featured),
            },
            update: {},
          });
          foodStats.migrated += 1;
        } catch (err) {
          foodStats.failed += 1;
          report.errors.push({ entity: 'food_items', legacyId: String(f._id), error: err.message });
        }
      } else {
        foodStats.migrated += 1;
      }
    }

    // 3. Orders -> food_orders + food_order_items + food_payments
    const orders = await orderModel.find({}).lean();
    const orderStats = track('food_orders');
    orderStats.sourceCount = orders.length;

    for (const o of orders) {
      const orderRef = o.orderReference || `UTP-LEG-${String(o._id).slice(-8).toUpperCase()}`;
      if (IS_EXECUTE) {
        try {
          const orderId = deterministicUuid('order', o._id);
          await prisma.$transaction(async (tx) => {
            const exists = await tx.foodOrder.findUnique({ where: { legacyMongoId: String(o._id) } });
            if (exists) {
              orderStats.skippedDuplicate += 1;
              return;
            }
            const userProfileId = o.userId ? deterministicUuid('user', o.userId) : null;
            const userExists = userProfileId
              ? await tx.userProfile.findUnique({ where: { id: userProfileId }, select: { id: true } })
              : null;

            await tx.foodOrder.create({
              data: {
                id: orderId,
                legacyMongoId: String(o._id),
                orderReference: orderRef,
                userProfileId: userExists ? userExists.id : null,
                customerName: `${o.address?.firstName || ''} ${o.address?.lastName || ''}`.trim() || 'Guest',
                email: String(o.address?.email || '').toLowerCase(),
                phone: String(o.address?.phone || '').slice(0, 24),
                deliveryStreet: String(o.address?.street || '').slice(0, 200),
                deliveryCity: String(o.address?.city || '').slice(0, 80),
                deliveryState: String(o.address?.state || '').slice(0, 80),
                deliveryZipcode: String(o.address?.zipcode || '').slice(0, 20),
                deliveryCountry: String(o.address?.country || 'India').slice(0, 80),
                subtotal: toDecimalString(o.subtotal),
                taxRate: toDecimalString(o.taxRate),
                taxAmount: toDecimalString(o.taxAmount),
                discount: toDecimalString(o.discount),
                deliveryCharge: toDecimalString(o.deliveryCharge),
                grandTotal: toDecimalString(o.amount),
                paymentMethod: mapPaymentMethod(o.paymentMethod),
                paymentStatus: mapPaymentStatus(o.paymentStatus),
                orderStatus: mapOrderStatus(o.status),
                specialInstructions: String(o.specialInstructions || '').slice(0, 500),
                adminNotes: String(o.adminNotes || '').slice(0, 600),
                statusHistoryJson: o.statusHistory || [],
                items: {
                  create: (o.items || []).map((it) => ({
                    foodItemId: null,
                    itemName: String(it.name || 'Item').slice(0, 120),
                    category: String(it.category || '').slice(0, 80),
                    unitPrice: toDecimalString(it.price),
                    quantity: Math.max(1, Math.min(50, Number(it.quantity || 1))),
                    lineTotal: toDecimalString(Number(it.price || 0) * Number(it.quantity || 1)),
                  })),
                },
                payments: {
                  create: [
                    {
                      paymentMethod: mapPaymentMethod(o.paymentMethod),
                      paymentStatus: mapPaymentStatus(o.paymentStatus),
                      amount: toDecimalString(o.amount),
                      upiTransactionReference: o.upiTransactionReference || null,
                      stripeSessionId: o.stripeSessionId || null,
                      submittedAt: o.paymentSubmittedAt || null,
                      verifiedAt: o.paymentVerifiedAt || null,
                      rejectionReason: String(o.paymentRejectionReason || '').slice(0, 300),
                    },
                  ],
                },
              },
            });
            orderStats.migrated += 1;
          });
        } catch (err) {
          orderStats.failed += 1;
          report.errors.push({ entity: 'food_orders', legacyId: String(o._id), error: err.message });
        }
      } else {
        orderStats.migrated += 1;
      }
    }

    // 4. Rooms, RoomBookings, Guests, History
    const rooms = await Room.find({}).lean();
    const roomStats = track('room_categories');
    roomStats.sourceCount = rooms.length;
    const roomMap = new Map();
    for (const r of rooms) {
      const id = deterministicUuid('room', r._id);
      roomMap.set(r.name, id);
      if (IS_EXECUTE) {
        await prisma.roomCategory.upsert({
          where: { name: r.name },
          create: {
            id,
            legacyMongoId: String(r._id),
            slug: r.slug,
            name: r.name,
            description: r.description,
            images: r.images || [],
            facilities: r.facilities || [],
            sizeSqFt: r.sizeSqFt || null,
            bedType: r.bedType || '',
            maxAdults: r.maxAdults || 2,
            maxChildren: r.maxChildren || 1,
            sampleTariffInr: r.sampleTariffInr !== null ? toDecimalString(r.sampleTariffInr) : null,
            livePricePerNight: r.livePricePerNight !== null ? toDecimalString(r.livePricePerNight) : null,
            totalInventory: r.totalInventory ?? null,
            isActive: r.isActive !== false,
          },
          update: {},
        });
      }
      roomStats.migrated += 1;
    }

    const bookings = await RoomBooking.find({}).lean();
    const bookingStats = track('room_bookings');
    bookingStats.sourceCount = bookings.length;
    for (const b of bookings) {
      if (!IS_EXECUTE) {
        bookingStats.migrated += 1;
        continue;
      }
      try {
        const roomCategoryId = roomMap.get(b.roomCategory);
        if (!roomCategoryId) {
          bookingStats.skippedDuplicate += 1;
          report.warnings.push(`Skipped room booking ${b.bookingReference}: missing room category ${b.roomCategory}`);
          continue;
        }
        const bookingId = deterministicUuid('room_booking', b._id);
        const [guests, history] = await Promise.all([
          RoomBookingGuest.find({ bookingId: b._id }).lean(),
          RoomBookingStatusHistory.find({ bookingId: b._id }).lean(),
        ]);
        await prisma.roomBooking.upsert({
          where: { legacyMongoId: String(b._id) },
          create: {
            id: bookingId,
            legacyMongoId: String(b._id),
            bookingReference: b.bookingReference,
            roomCategoryId,
            customerName: b.customerName,
            email: b.email,
            phone: b.phone,
            numberOfRooms: b.numberOfRooms,
            checkIn: new Date(`${b.checkIn}T00:00:00.000Z`),
            checkOut: new Date(`${b.checkOut}T00:00:00.000Z`),
            nights: b.nights,
            adults: b.adults,
            children: b.children,
            specialRequests: b.specialRequests || '',
            pricePerNight: b.pricePerNight !== null ? toDecimalString(b.pricePerNight) : null,
            isSamplePricing: Boolean(b.isSamplePricing),
            taxRate: toDecimalString(b.taxRate),
            taxAmount: toDecimalString(b.taxAmount),
            totalAmount: toDecimalString(b.totalAmount),
            paymentMethod: mapPaymentMethod(b.paymentMethod),
            paymentStatus: mapPaymentStatus(b.paymentStatus),
            upiTransactionReference: b.upiTransactionReference || null,
            bookingStatus: mapBookingStatus(b.bookingStatus),
            bookingMode: b.bookingMode || 'booking_request',
            adminNotes: b.adminNotes || '',
            guests: {
              create: guests.map((g) => ({
                fullName: g.fullName,
                guestType: g.guestType === 'child' ? 'child' : 'adult',
                age: g.age ?? null,
                notes: g.notes || '',
              })),
            },
            statusHistory: {
              create: history.map((h) => ({
                eventType: h.eventType || 'status_change',
                previousStatus: h.previousStatus ? mapBookingStatus(h.previousStatus) : null,
                newStatus: h.newStatus ? mapBookingStatus(h.newStatus) : null,
                previousPaymentStatus: h.previousPaymentStatus ? mapPaymentStatus(h.previousPaymentStatus) : null,
                newPaymentStatus: h.newPaymentStatus ? mapPaymentStatus(h.newPaymentStatus) : null,
                changedByRole: h.changedByRole || 'system',
                note: h.note || '',
              })),
            },
          },
          update: {},
        });
        bookingStats.migrated += 1;
      } catch (err) {
        bookingStats.failed += 1;
        report.errors.push({ entity: 'room_bookings', legacyId: String(b._id), error: err.message });
      }
    }

    // 5. Reservations, Events, Contacts, Gallery counts
    const [resCount, evtCount, conCount, galCount] = await Promise.all([
      reservationModel.countDocuments({}),
      eventInquiryModel.countDocuments({}),
      contactModel.countDocuments({}),
      galleryModel.countDocuments({}),
    ]);
    track('table_reservations').sourceCount = resCount;
    track('event_inquiries').sourceCount = evtCount;
    track('contact_inquiries').sourceCount = conCount;
    track('gallery_items').sourceCount = galCount;

    report.completedAt = new Date().toISOString();
    const outPath = path.join(process.cwd(), `migration-reconciliation-${MODE}.json`);
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`[Migration] Completed (${MODE}). Reconciliation report written to ${outPath}`);
    console.log(JSON.stringify(report.entities, null, 2));
  } finally {
    await mongoose.disconnect().catch(() => {});
    if (prisma) await prisma.$disconnect().catch(() => {});
  }
};

run().catch((err) => {
  console.error('[Migration] Fatal error:', err.message);
  process.exit(1);
});
