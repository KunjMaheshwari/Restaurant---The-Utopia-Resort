import { getTaxRatePercent } from '../../../config/env.js';
import { isPrototypeMode } from '../../../config/prototypeConfig.js';
import { dispatchNotification } from '../../../services/notificationService.js';
import { badRequest, conflict, forbidden, notFound } from '../../../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js';
import { escapeRegex, getTodayIsoDate, isValidIsoDate } from '../../../utils/validators.js';
import { generateBookingReference } from '../../utils/reference.js';
import { toCsv } from '../../utils/csv.js';
import {
  ROOM_BOOKING_STATUSES,
  ROOM_PAYMENT_STATUSES,
  Room,
  RoomAvailability,
  RoomBooking,
  RoomBookingGuest,
  RoomBookingStatusHistory,
} from './roomBooking.model.js';
import { enumerateStayDates, isBookingTransitionAllowed } from './roomBooking.validation.js';

export const DEFAULT_ROOM_CATALOG = [
  {
    slug: 'suite-room',
    name: 'Suite Room',
    description:
      'Spacious signature suite crafted for elevated royal comfort, tasteful interiors, and tranquil views.',
    images: ['/assets/rooms/suite-room.jpg'],
    facilities: [
      'Air Conditioning',
      'Separate Seating Area',
      'Complimentary Wi-Fi',
      'LED Television',
      'Tea/Coffee Maker',
      '24-Hour Room Service',
      'Pool & Garden Access',
    ],
    sizeSqFt: 450,
    bedType: 'King Bed + Living Lounge',
    maxAdults: 3,
    maxChildren: 2,
    sampleTariffInr: 7500,
  },
  {
    slug: 'premier-room',
    name: 'Premier Room',
    description:
      'Over 300 square feet with two king-sized double beds and lush greenery views — ideal for family vacations.',
    images: ['/assets/rooms/premier-room.jpg'],
    facilities: [
      'Air Conditioning',
      'Garden View',
      'Complimentary Wi-Fi',
      'LED Television',
      'Tea/Coffee Maker',
      'Room Service',
    ],
    sizeSqFt: 320,
    bedType: 'Two King-Sized Double Beds',
    maxAdults: 4,
    maxChildren: 2,
    sampleTariffInr: 5800,
  },
  {
    slug: 'cottage-family-room',
    name: 'Cottage Family Room',
    description:
      'Surrounded by lush greenery and serene water bodies for relaxing family retreats.',
    images: ['/assets/rooms/cottage-family-room.jpg'],
    facilities: [
      'Private Sit-Out',
      'Water Body & Lawn Views',
      'Air Conditioning',
      'Complimentary Wi-Fi',
      'LED Television',
      'Room Service',
    ],
    sizeSqFt: 380,
    bedType: 'Family Cottage Configuration',
    maxAdults: 4,
    maxChildren: 2,
    sampleTariffInr: 6400,
  },
  {
    slug: 'deluxe-room',
    name: 'Deluxe Room',
    description:
      'Designed for modern travelers seeking leisurely comfort with a spacious Queen-size bed.',
    images: ['/assets/rooms/deluxe-room.jpg'],
    facilities: [
      'Air Conditioning',
      'Complimentary Wi-Fi',
      'LED Television',
      'Tea/Coffee Maker',
      'Room Service',
    ],
    sizeSqFt: 260,
    bedType: 'Queen-Size Bed',
    maxAdults: 2,
    maxChildren: 1,
    sampleTariffInr: 4500,
  },
  {
    slug: 'interconnected-room',
    name: 'Interconnected Room',
    description:
      'Adjoining rooms with private balcony views overlooking manicured gardens.',
    images: ['/assets/rooms/interconnected-room.jpg'],
    facilities: [
      'Interconnecting Door',
      'Private Balcony',
      'Garden Views',
      'Air Conditioning',
      'Complimentary Wi-Fi',
      'LED Television',
    ],
    sizeSqFt: 520,
    bedType: 'Two Adjoining Rooms',
    maxAdults: 4,
    maxChildren: 3,
    sampleTariffInr: 8200,
  },
];

/**
 * Ensures the 5 verified room categories exist in MongoDB without inventing live prices
 * or live inventory counts. Safe and idempotent.
 */
export const ensureDefaultRooms = async () => {
  const existingCount = await Room.countDocuments({});
  if (existingCount >= DEFAULT_ROOM_CATALOG.length) {
    return Room.find({ isActive: true }).sort({ sampleTariffInr: -1 }).lean();
  }
  for (const item of DEFAULT_ROOM_CATALOG) {
    await Room.updateOne(
      { name: item.name },
      {
        $setOnInsert: {
          ...item,
          livePricePerNight: null,
          totalInventory: null,
          isActive: true,
        },
      },
      { upsert: true }
    );
  }
  return Room.find({ isActive: true }).sort({ sampleTariffInr: -1 }).lean();
};

export const listRoomsCatalog = async () => {
  const rooms = await ensureDefaultRooms();
  const prototypeMode = isPrototypeMode();
  return rooms.map((r) => ({
    id: r._id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    images: r.images,
    image: r.images?.[0] || '',
    facilities: r.facilities,
    sizeSqFt: r.sizeSqFt,
    bedType: r.bedType,
    maxAdults: r.maxAdults,
    maxChildren: r.maxChildren,
    sampleTariffInr: r.sampleTariffInr,
    livePricePerNight: r.livePricePerNight,
    totalInventory: r.totalInventory,
    pricingMode: r.livePricePerNight !== null ? 'live' : 'sample_only',
    bookingMode: r.totalInventory !== null ? 'live_inventory' : 'booking_request',
    prototypeMode,
  }));
};

/**
 * Atomically reserves per-date inventory rows ONLY when management has configured
 * RoomAvailability records for the requested dates. Rolls back on any conflict.
 */
const reserveInventoryAtomically = async (roomCategory, stayDates, numberOfRooms) => {
  const configuredRows = await RoomAvailability.find({
    roomCategory,
    date: { $in: stayDates },
  }).lean();

  if (configuredRows.length === 0) {
    return { mode: 'booking_request', reservedDates: [] };
  }

  // If any configured date is explicitly blocked, reject immediately
  const blocked = configuredRows.find((r) => r.isBlocked);
  if (blocked) {
    throw conflict(`Selected room category is unavailable on ${blocked.date}.`);
  }

  const reservedDates = [];
  try {
    for (const row of configuredRows) {
      const updated = await RoomAvailability.findOneAndUpdate(
        {
          _id: row._id,
          isBlocked: false,
          $expr: {
            $gte: [
              { $subtract: [{ $subtract: ['$totalRooms', '$blockedRooms'] }, '$reservedRooms'] },
              numberOfRooms,
            ],
          },
        },
        { $inc: { reservedRooms: numberOfRooms } },
        { new: true }
      );
      if (!updated) {
        throw conflict(
          `Insufficient room availability for ${roomCategory} on ${row.date}. Please adjust rooms or dates.`
        );
      }
      reservedDates.push(row.date);
    }
    return { mode: 'live_inventory', reservedDates };
  } catch (err) {
    if (reservedDates.length > 0) {
      await RoomAvailability.updateMany(
        { roomCategory, date: { $in: reservedDates } },
        { $inc: { reservedRooms: -numberOfRooms } }
      ).catch(() => {});
    }
    throw err;
  }
};

const releaseInventoryDates = async (booking) => {
  if (!booking?.inventoryReservedDates?.length || !booking.numberOfRooms) return;
  await RoomAvailability.updateMany(
    {
      roomCategory: booking.roomCategory,
      date: { $in: booking.inventoryReservedDates },
      reservedRooms: { $gte: booking.numberOfRooms },
    },
    { $inc: { reservedRooms: -booking.numberOfRooms } }
  ).catch(() => {});
};

const appendHistory = async ({
  bookingId,
  eventType = 'status_change',
  previousStatus = null,
  newStatus = null,
  previousPaymentStatus = null,
  newPaymentStatus = null,
  user,
  note = '',
}) => {
  return RoomBookingStatusHistory.create({
    bookingId,
    eventType,
    previousStatus,
    newStatus,
    previousPaymentStatus,
    newPaymentStatus,
    changedBy: user?.id || 'system',
    changedByEmail: user?.email || null,
    changedByRole: user?.role === 'admin' ? 'admin' : user?.id ? 'customer' : 'system',
    note: String(note || '').slice(0, 500),
  });
};

export const checkRoomAvailability = async ({ roomCategory, checkIn, checkOut, numberOfRooms = 1 }) => {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || checkOut <= checkIn) {
    throw badRequest('Valid check-in and check-out dates are required.');
  }
  const stayDates = enumerateStayDates(checkIn, checkOut);
  const rows = await RoomAvailability.find({
    roomCategory,
    date: { $in: stayDates },
  }).lean();

  if (rows.length === 0) {
    return {
      available: true,
      mode: 'booking_request',
      label: 'Pending Confirmation',
      note: 'Live room inventory has not been configured by resort management. Submissions are recorded as booking requests pending confirmation.',
      unavailableDates: [],
    };
  }

  const unavailableDates = [];
  for (const row of rows) {
    const remaining = Math.max(0, row.totalRooms - row.blockedRooms - row.reservedRooms);
    if (row.isBlocked || remaining < numberOfRooms) {
      unavailableDates.push({ date: row.date, remaining, isBlocked: row.isBlocked });
    }
  }

  return {
    available: unavailableDates.length === 0,
    mode: 'live_inventory',
    label: unavailableDates.length === 0 ? 'Available' : 'Unavailable for selected dates',
    unavailableDates,
  };
};

export const createRoomBooking = async ({ data, user }) => {
  // Idempotency guard prevents accidental double submissions
  if (data.idempotencyKey) {
    const existing = await RoomBooking.findOne({
      userId: user.id,
      idempotencyKey: data.idempotencyKey,
    }).lean();
    if (existing) {
      return { booking: existing, duplicate: true };
    }
  }

  // Prevent duplicate active booking overlap for the same customer & room category
  const overlapping = await RoomBooking.findOne({
    userId: user.id,
    roomCategory: data.roomCategory,
    bookingStatus: { $in: ['Pending', 'Confirmed', 'Checked In'] },
    checkIn: { $lt: data.checkOut },
    checkOut: { $gt: data.checkIn },
  }).lean();

  if (overlapping) {
    throw conflict(
      `You already have an active ${data.roomCategory} booking (${overlapping.bookingReference}) covering overlapping dates.`
    );
  }

  if (data.upiTransactionReference) {
    const dupUtr = await RoomBooking.findOne({
      upiTransactionReference: data.upiTransactionReference,
      paymentStatus: { $in: ['Submitted', 'Verified'] },
      bookingStatus: { $nin: ['Cancelled', 'Rejected'] },
    }).lean();
    if (dupUtr) {
      throw conflict('This UPI transaction reference (UTR) has already been submitted.');
    }
  }

  const rooms = await ensureDefaultRooms();
  const room = rooms.find((r) => r.name === data.roomCategory);

  const stayDates = enumerateStayDates(data.checkIn, data.checkOut);
  const { mode: inventoryMode, reservedDates } = await reserveInventoryAtomically(
    data.roomCategory,
    stayDates,
    data.numberOfRooms
  );

  // Use livePricePerNight only if explicitly configured by resort management
  const hasLivePrice = room && room.livePricePerNight !== null && room.livePricePerNight > 0;
  const pricePerNight = hasLivePrice ? room.livePricePerNight : null;
  const taxRate = hasLivePrice ? getTaxRatePercent() : 0;
  const subtotal = hasLivePrice ? Number((pricePerNight * data.nights * data.numberOfRooms).toFixed(2)) : 0;
  const taxAmount = hasLivePrice ? Number(((subtotal * taxRate) / 100).toFixed(2)) : 0;
  const totalAmount = Number((subtotal + taxAmount).toFixed(2));

  const bookingReference = generateBookingReference();
  const initialPaymentStatus =
    data.paymentMethod === 'UPI_QR' && data.upiTransactionReference ? 'Submitted' : 'Pending';

  let booking;
  try {
    booking = await RoomBooking.create({
      bookingReference,
      userId: user.id,
      customerName: data.customerName,
      email: data.email,
      phone: data.phone,
      roomId: room?._id || null,
      roomCategory: data.roomCategory,
      numberOfRooms: data.numberOfRooms,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      nights: data.nights,
      adults: data.adults,
      children: data.children,
      specialRequests: data.specialRequests,
      pricePerNight,
      isSamplePricing: !hasLivePrice,
      taxRate,
      taxAmount,
      totalAmount,
      paymentMethod: data.paymentMethod,
      paymentStatus: initialPaymentStatus,
      upiTransactionReference: data.upiTransactionReference,
      paymentSubmittedAt: initialPaymentStatus === 'Submitted' ? new Date() : null,
      bookingStatus: 'Pending', // NEVER auto-confirmed on customer submission
      bookingMode: inventoryMode,
      inventoryReservedDates: reservedDates,
      idempotencyKey: data.idempotencyKey,
    });
  } catch (err) {
    // Release any reserved inventory if insert fails
    if (reservedDates.length > 0) {
      await releaseInventoryDates({
        roomCategory: data.roomCategory,
        inventoryReservedDates: reservedDates,
        numberOfRooms: data.numberOfRooms,
      });
    }
    if (err?.code === 11000) {
      if (String(err.message || '').includes('uniq_active_room_upi_utr')) {
        throw conflict('This UPI transaction reference (UTR) has already been submitted.');
      }
      throw conflict('A matching booking request already exists for these dates.');
    }
    throw err;
  }

  if (data.guests?.length > 0) {
    await RoomBookingGuest.insertMany(
      data.guests.map((g) => ({ ...g, bookingId: booking._id }))
    );
  }

  await appendHistory({
    bookingId: booking._id,
    eventType: 'created',
    previousStatus: null,
    newStatus: 'Pending',
    previousPaymentStatus: null,
    newPaymentStatus: initialPaymentStatus,
    user,
    note:
      inventoryMode === 'booking_request'
        ? 'Booking request submitted (Pending Confirmation — live inventory not yet configured).'
        : 'Booking request submitted against live inventory (Pending Confirmation).',
  });

  await dispatchNotification({
    type: 'room_booking_received',
    recipient: booking.email,
    subject: `Room Booking Request ${booking.bookingReference} Received — THE UTOPIA RESORT`,
    dedupKey: `rb-created:${booking.bookingReference}`,
    payload: {
      bookingReference: booking.bookingReference,
      roomCategory: booking.roomCategory,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      status: booking.bookingStatus,
      note: 'Pending Confirmation by our reservations desk.',
    },
  });

  return { booking, duplicate: false };
};

export const listCustomerBookings = async ({ userId, query }) => {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const [items, total] = await Promise.all([
    RoomBooking.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    RoomBooking.countDocuments({ userId }),
  ]);
  return { data: items, pagination: buildPaginationMeta({ page, limit, total }) };
};

export const getBookingDetails = async ({ id, user }) => {
  const booking = await RoomBooking.findById(id).lean();
  if (!booking) throw notFound('Room booking not found.');

  if (user.role !== 'admin' && booking.userId !== user.id) {
    throw forbidden('Not authorized to access this room booking.');
  }

  const [guests, history] = await Promise.all([
    RoomBookingGuest.find({ bookingId: booking._id }).sort({ createdAt: 1 }).lean(),
    RoomBookingStatusHistory.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return { booking, guests, history };
};

export const cancelCustomerBooking = async ({ id, user, reason = 'Cancelled by guest' }) => {
  const existing = await RoomBooking.findById(id);
  if (!existing) throw notFound('Room booking not found.');
  if (user.role !== 'admin' && existing.userId !== user.id) {
    throw forbidden('Not authorized to cancel this room booking.');
  }
  if (!['Pending', 'Confirmed'].includes(existing.bookingStatus)) {
    throw badRequest(`Cannot cancel a booking in "${existing.bookingStatus}" status.`);
  }

  const updated = await RoomBooking.findOneAndUpdate(
    { _id: id, bookingStatus: { $in: ['Pending', 'Confirmed'] } },
    {
      $set: {
        bookingStatus: 'Cancelled',
        cancellationReason: String(reason).slice(0, 300),
        cancelledAt: new Date(),
        cancelledBy: user.id,
        inventoryReservedDates: [],
      },
    },
    { new: true }
  );

  if (!updated) {
    throw conflict('Booking status changed concurrently. Please refresh and try again.');
  }

  await releaseInventoryDates(existing);

  await appendHistory({
    bookingId: updated._id,
    eventType: 'cancelled',
    previousStatus: existing.bookingStatus,
    newStatus: 'Cancelled',
    user,
    note: reason,
  });

  await dispatchNotification({
    type: 'room_booking_status',
    recipient: updated.email,
    subject: `Room Booking ${updated.bookingReference} Cancelled — THE UTOPIA RESORT`,
    dedupKey: `rb-status:${updated._id}:Cancelled`,
    payload: {
      bookingReference: updated.bookingReference,
      roomCategory: updated.roomCategory,
      status: 'Cancelled',
      reason,
    },
  });

  return updated;
};

const buildAdminFilter = (query = {}) => {
  const filter = {};
  if (query.bookingStatus && query.bookingStatus !== 'All' && ROOM_BOOKING_STATUSES.includes(query.bookingStatus)) {
    filter.bookingStatus = query.bookingStatus;
  }
  if (query.paymentStatus && query.paymentStatus !== 'All' && ROOM_PAYMENT_STATUSES.includes(query.paymentStatus)) {
    filter.paymentStatus = query.paymentStatus;
  }
  if (query.roomCategory && query.roomCategory !== 'All') {
    filter.roomCategory = String(query.roomCategory).trim();
  }
  if (query.checkInFrom && isValidIsoDate(String(query.checkInFrom))) {
    filter.checkIn = { ...(filter.checkIn || {}), $gte: String(query.checkInFrom) };
  }
  if (query.checkInTo && isValidIsoDate(String(query.checkInTo))) {
    filter.checkIn = { ...(filter.checkIn || {}), $lte: String(query.checkInTo) };
  }
  if (query.checkOutTo && isValidIsoDate(String(query.checkOutTo))) {
    filter.checkOut = { ...(filter.checkOut || {}), $lte: String(query.checkOutTo) };
  }
  if (query.search && String(query.search).trim()) {
    const escaped = escapeRegex(String(query.search).trim());
    const regex = { $regex: escaped, $options: 'i' };
    filter.$or = [
      { bookingReference: regex },
      { customerName: regex },
      { email: regex },
      { phone: regex },
    ];
  }
  return filter;
};

export const listAdminBookings = async (query = {}) => {
  const filter = buildAdminFilter(query);
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 25, maxLimit: 100 });
  const [items, total] = await Promise.all([
    RoomBooking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    RoomBooking.countDocuments(filter),
  ]);
  return { data: items, pagination: buildPaginationMeta({ page, limit, total }) };
};

export const updateAdminBookingStatus = async ({ id, nextStatus, adminNotes, user }) => {
  if (!ROOM_BOOKING_STATUSES.includes(nextStatus)) {
    throw badRequest(`Invalid booking status: ${nextStatus}`);
  }
  const existing = await RoomBooking.findById(id);
  if (!existing) throw notFound('Room booking not found.');

  if (!isBookingTransitionAllowed(existing.bookingStatus, nextStatus)) {
    throw badRequest(`Cannot transition booking from "${existing.bookingStatus}" to "${nextStatus}".`);
  }

  const shouldRelease = ['Rejected', 'Cancelled'].includes(nextStatus);
  const setFields = { bookingStatus: nextStatus };
  if (adminNotes !== undefined) {
    setFields.adminNotes = String(adminNotes).trim().slice(0, 1000);
  }
  if (nextStatus === 'Cancelled') {
    setFields.cancelledAt = new Date();
    setFields.cancelledBy = user.id;
  }
  if (shouldRelease) {
    setFields.inventoryReservedDates = [];
  }

  const updated = await RoomBooking.findOneAndUpdate(
    { _id: id, bookingStatus: existing.bookingStatus },
    { $set: setFields },
    { new: true }
  );
  if (!updated) {
    throw conflict('Booking was updated concurrently. Please refresh and retry.');
  }

  if (shouldRelease) {
    await releaseInventoryDates(existing);
  }

  await appendHistory({
    bookingId: updated._id,
    eventType: nextStatus === 'Cancelled' ? 'cancelled' : 'status_change',
    previousStatus: existing.bookingStatus,
    newStatus: nextStatus,
    user,
    note: adminNotes || `Status updated to ${nextStatus}.`,
  });

  if (['Confirmed', 'Rejected', 'Cancelled'].includes(nextStatus)) {
    await dispatchNotification({
      type: 'room_booking_status',
      recipient: updated.email,
      subject: `Room Booking ${updated.bookingReference} ${nextStatus} — THE UTOPIA RESORT`,
      dedupKey: `rb-status:${updated._id}:${nextStatus}`,
      payload: {
        bookingReference: updated.bookingReference,
        roomCategory: updated.roomCategory,
        status: nextStatus,
        adminNotes: updated.adminNotes,
      },
    });
  }

  return updated;
};

export const updateAdminBookingPayment = async ({ id, paymentStatus, note, user }) => {
  const existing = await RoomBooking.findById(id);
  if (!existing) throw notFound('Room booking not found.');

  const now = new Date();
  const setFields = { paymentStatus };
  if (paymentStatus === 'Verified') {
    setFields.paymentVerifiedAt = now;
    setFields.paymentVerifiedBy = user.id;
    setFields.paymentVerifiedByEmail = user.email || null;
    setFields.paymentRejectionReason = '';
  } else if (paymentStatus === 'Rejected') {
    setFields.paymentVerifiedAt = now;
    setFields.paymentVerifiedBy = user.id;
    setFields.paymentVerifiedByEmail = user.email || null;
    setFields.paymentRejectionReason = note;
  }

  const updated = await RoomBooking.findOneAndUpdate(
    { _id: id, paymentStatus: existing.paymentStatus },
    { $set: setFields },
    { new: true }
  );
  if (!updated) {
    throw conflict('Booking payment state changed concurrently. Please refresh.');
  }

  await appendHistory({
    bookingId: updated._id,
    eventType: 'payment_update',
    previousPaymentStatus: existing.paymentStatus,
    newPaymentStatus: paymentStatus,
    user,
    note: note || `Payment marked ${paymentStatus}.`,
  });

  await dispatchNotification({
    type: 'room_booking_payment',
    recipient: updated.email,
    subject: `Payment ${paymentStatus} for Booking ${updated.bookingReference} — THE UTOPIA RESORT`,
    dedupKey: `rb-pay:${updated._id}:${paymentStatus}:${existing.paymentStatus}`,
    payload: {
      bookingReference: updated.bookingReference,
      paymentStatus,
      note,
    },
  });

  return updated;
};

export const addAdminBookingNote = async ({ id, note, user }) => {
  const cleanNote = String(note || '').trim().slice(0, 1000);
  if (!cleanNote) throw badRequest('Note text is required.');

  const updated = await RoomBooking.findByIdAndUpdate(
    id,
    { $set: { adminNotes: cleanNote } },
    { new: true }
  );
  if (!updated) throw notFound('Room booking not found.');

  await appendHistory({
    bookingId: updated._id,
    eventType: 'note_added',
    user,
    note: cleanNote,
  });

  return updated;
};

export const getRoomBookingStats = async () => {
  const today = getTodayIsoDate();
  const nextWeekDate = new Date();
  nextWeekDate.setUTCDate(nextWeekDate.getUTCDate() + 7);
  const nextWeek = nextWeekDate.toISOString().slice(0, 10);

  const [facet] = await RoomBooking.aggregate([
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalBookings: { $sum: 1 },
              pendingBookings: {
                $sum: { $cond: [{ $eq: ['$bookingStatus', 'Pending'] }, 1, 0] },
              },
              confirmedBookings: {
                $sum: { $cond: [{ $eq: ['$bookingStatus', 'Confirmed'] }, 1, 0] },
              },
              cancelledBookings: {
                $sum: { $cond: [{ $eq: ['$bookingStatus', 'Cancelled'] }, 1, 0] },
              },
              checkedInBookings: {
                $sum: { $cond: [{ $eq: ['$bookingStatus', 'Checked In'] }, 1, 0] },
              },
              upcomingCheckIns: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$bookingStatus', ['Confirmed', 'Pending']] },
                        { $gte: ['$checkIn', today] },
                        { $lte: ['$checkIn', nextWeek] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              upcomingCheckOuts: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$bookingStatus', ['Confirmed', 'Checked In']] },
                        { $gte: ['$checkOut', today] },
                        { $lte: ['$checkOut', nextWeek] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              // STRICT: Only Verified payments count toward collected booking revenue
              bookingRevenue: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$paymentStatus', 'Verified'] },
                        { $not: [{ $in: ['$bookingStatus', ['Cancelled', 'Rejected']] }] },
                      ],
                    },
                    '$totalAmount',
                    0,
                  ],
                },
              },
              pendingPaymentsCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$paymentStatus', ['Pending', 'Submitted']] },
                        { $not: [{ $in: ['$bookingStatus', ['Cancelled', 'Rejected']] }] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              pendingPaymentsAmount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$paymentStatus', ['Pending', 'Submitted']] },
                        { $not: [{ $in: ['$bookingStatus', ['Cancelled', 'Rejected']] }] },
                      ],
                    },
                    '$totalAmount',
                    0,
                  ],
                },
              },
            },
          },
        ],
      },
    },
  ]);

  const s = facet?.summary?.[0] || {};
  return {
    totalBookings: s.totalBookings || 0,
    pendingBookings: s.pendingBookings || 0,
    confirmedBookings: s.confirmedBookings || 0,
    checkedInBookings: s.checkedInBookings || 0,
    cancelledBookings: s.cancelledBookings || 0,
    upcomingCheckIns: s.upcomingCheckIns || 0,
    upcomingCheckOuts: s.upcomingCheckOuts || 0,
    bookingRevenue: Number((s.bookingRevenue || 0).toFixed(2)),
    pendingPaymentsCount: s.pendingPaymentsCount || 0,
    pendingPaymentsAmount: Number((s.pendingPaymentsAmount || 0).toFixed(2)),
  };
};

export const exportBookingsCsv = async (query = {}) => {
  const filter = buildAdminFilter(query);
  const rows = await RoomBooking.find(filter).sort({ createdAt: -1 }).limit(5000).lean();
  const columns = [
    { key: 'bookingReference', header: 'Booking Reference' },
    { key: 'customerName', header: 'Customer Name' },
    { key: 'email', header: 'Email' },
    { key: 'phone', header: 'Phone' },
    { key: 'roomCategory', header: 'Room Category' },
    { key: 'numberOfRooms', header: 'Rooms' },
    { key: 'checkIn', header: 'Check-In' },
    { key: 'checkOut', header: 'Check-Out' },
    { key: 'nights', header: 'Nights' },
    { key: 'adults', header: 'Adults' },
    { key: 'children', header: 'Children' },
    { key: 'bookingStatus', header: 'Booking Status' },
    { key: 'paymentMethod', header: 'Payment Method' },
    { key: 'paymentStatus', header: 'Payment Status' },
    { key: 'totalAmount', header: 'Total Amount (INR)' },
    { key: 'isSamplePricing', header: 'Sample Pricing', format: (r) => (r.isSamplePricing ? 'Yes' : 'No') },
    { key: 'adminNotes', header: 'Admin Notes' },
    { key: 'createdAt', header: 'Created At', format: (r) => (r.createdAt ? new Date(r.createdAt).toISOString() : '') },
  ];
  return toCsv(rows, columns);
};
