import { getPrisma } from '../../../config/prisma.js';
import { getTaxRatePercent } from '../../../config/env.js';
import { dispatchNotification } from '../../../services/notificationService.js';
import { badRequest, conflict, forbidden, notFound } from '../../../utils/AppError.js';
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js';
import { mapRoomBooking, mapRoomCategory, toNum } from '../../../utils/prismaMappers.js';
import { getTodayIsoDate, isValidIsoDate } from '../../../utils/validators.js';
import { generateBookingReference } from '../../utils/reference.js';
import { toCsv } from '../../utils/csv.js';
import {
  ROOM_BOOKING_STATUSES,
  ROOM_PAYMENT_STATUSES,
  enumerateStayDates,
  fromPrismaBookingStatus,
  isBookingTransitionAllowed,
  toPrismaBookingStatus,
} from './roomBooking.validation.js';

export const DEFAULT_ROOM_CATALOG = [
  {
    slug: 'suite-room',
    name: 'Suite Room',
    description:
      'Spacious signature suite crafted for elevated royal comfort, tasteful interiors, and tranquil views.',
    images: ['/assets/rooms/suite-room.jpg'],
    facilities: ['Air Conditioning', 'Separate Seating Area', 'Complimentary Wi-Fi', 'LED Television', 'Tea/Coffee Maker', '24-Hour Room Service', 'Pool & Garden Access'],
    sizeSqFt: 450,
    bedType: 'King Bed + Living Lounge',
    maxAdults: 3,
    maxChildren: 2,
    sampleTariffInr: '7500.00',
  },
  {
    slug: 'premier-room',
    name: 'Premier Room',
    description:
      'Over 300 square feet with two king-sized double beds and lush greenery views — ideal for family vacations.',
    images: ['/assets/rooms/premier-room.jpg'],
    facilities: ['Air Conditioning', 'Garden View', 'Complimentary Wi-Fi', 'LED Television', 'Tea/Coffee Maker', 'Room Service'],
    sizeSqFt: 320,
    bedType: 'Two King-Sized Double Beds',
    maxAdults: 4,
    maxChildren: 2,
    sampleTariffInr: '5800.00',
  },
  {
    slug: 'cottage-family-room',
    name: 'Cottage Family Room',
    description:
      'Surrounded by lush greenery and serene water bodies for relaxing family retreats.',
    images: ['/assets/rooms/cottage-family-room.jpg'],
    facilities: ['Private Sit-Out', 'Water Body & Lawn Views', 'Air Conditioning', 'Complimentary Wi-Fi', 'LED Television', 'Room Service'],
    sizeSqFt: 380,
    bedType: 'Family Cottage Configuration',
    maxAdults: 4,
    maxChildren: 2,
    sampleTariffInr: '6400.00',
  },
  {
    slug: 'deluxe-room',
    name: 'Deluxe Room',
    description:
      'Designed for modern travelers seeking leisurely comfort with a spacious Queen-size bed.',
    images: ['/assets/rooms/deluxe-room.jpg'],
    facilities: ['Air Conditioning', 'Complimentary Wi-Fi', 'LED Television', 'Tea/Coffee Maker', 'Room Service'],
    sizeSqFt: 260,
    bedType: 'Queen-Size Bed',
    maxAdults: 2,
    maxChildren: 1,
    sampleTariffInr: '4500.00',
  },
  {
    slug: 'interconnected-room',
    name: 'Interconnected Room',
    description:
      'Adjoining rooms with private balcony views overlooking manicured gardens.',
    images: ['/assets/rooms/interconnected-room.jpg'],
    facilities: ['Interconnecting Door', 'Private Balcony', 'Garden Views', 'Air Conditioning', 'Complimentary Wi-Fi', 'LED Television'],
    sizeSqFt: 520,
    bedType: 'Two Adjoining Rooms',
    maxAdults: 4,
    maxChildren: 3,
    sampleTariffInr: '8200.00',
  },
];

export const ensureDefaultRooms = async () => {
  const prisma = getPrisma();
  const count = await prisma.roomCategory.count();
  if (count < DEFAULT_ROOM_CATALOG.length) {
    for (const item of DEFAULT_ROOM_CATALOG) {
      await prisma.roomCategory.upsert({
        where: { name: item.name },
        create: {
          ...item,
          livePricePerNight: null,
          totalInventory: null,
          isActive: true,
        },
        update: {},
      });
    }
  }
  return prisma.roomCategory.findMany({
    where: { isActive: true },
    orderBy: { sampleTariffInr: 'desc' },
  });
};

export const listRoomsCatalog = async () => {
  const rooms = await ensureDefaultRooms();
  return rooms.map(mapRoomCategory);
};

export const checkRoomAvailability = async ({ roomCategory, checkIn, checkOut, numberOfRooms = 1 }) => {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut) || checkOut <= checkIn) {
    throw badRequest('Valid check-in and check-out dates are required.');
  }
  const prisma = getPrisma();
  const room = await prisma.roomCategory.findUnique({ where: { name: roomCategory } });
  if (!room) throw notFound('Room category not found.');

  const stayDates = enumerateStayDates(checkIn, checkOut).map((d) => new Date(`${d}T00:00:00.000Z`));
  const rows = await prisma.roomAvailability.findMany({
    where: { roomCategoryId: room.id, date: { in: stayDates } },
  });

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
      unavailableDates.push({
        date: row.date.toISOString().slice(0, 10),
        remaining,
        isBlocked: row.isBlocked,
      });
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
  const prisma = getPrisma();
  const authUserId = user.authUserId || user.id;
  const userProfileId = user.profileId || null;

  if (data.idempotencyKey && userProfileId) {
    const existing = await prisma.roomBooking.findFirst({
      where: { userProfileId, idempotencyKey: data.idempotencyKey },
      include: { roomCategory: true },
    });
    if (existing) {
      return { booking: mapRoomBooking(existing), duplicate: true };
    }
  }

  const rooms = await ensureDefaultRooms();
  const room = rooms.find((r) => r.name === data.roomCategory);
  if (!room) throw badRequest('Please select a valid room category.');

  const checkInDate = new Date(`${data.checkIn}T00:00:00.000Z`);
  const checkOutDate = new Date(`${data.checkOut}T00:00:00.000Z`);

  const overlapping = await prisma.roomBooking.findFirst({
    where: {
      authUserId,
      roomCategoryId: room.id,
      bookingStatus: { in: ['Pending', 'Confirmed', 'CheckedIn'] },
      checkIn: { lt: checkOutDate },
      checkOut: { gt: checkInDate },
    },
    select: { bookingReference: true },
  });
  if (overlapping) {
    throw conflict(
      `You already have an active ${data.roomCategory} booking (${overlapping.bookingReference}) covering overlapping dates.`
    );
  }

  if (data.upiTransactionReference) {
    const dupUtr = await prisma.roomBooking.findFirst({
      where: {
        upiTransactionReference: data.upiTransactionReference,
        paymentStatus: { in: ['Submitted', 'Verified'] },
        bookingStatus: { notIn: ['Cancelled', 'Rejected'] },
      },
      select: { id: true },
    });
    if (dupUtr) throw conflict('This UPI transaction reference (UTR) has already been submitted.');
  }

  const stayDates = enumerateStayDates(data.checkIn, data.checkOut).map((d) => new Date(`${d}T00:00:00.000Z`));
  const hasLivePrice = room.livePricePerNight !== null && Number(room.livePricePerNight) > 0;
  const pricePerNight = hasLivePrice ? Number(room.livePricePerNight) : null;
  const taxRate = hasLivePrice ? getTaxRatePercent() : 0;
  const subtotal = hasLivePrice ? Number((pricePerNight * data.nights * data.numberOfRooms).toFixed(2)) : 0;
  const taxAmount = hasLivePrice ? Number(((subtotal * taxRate) / 100).toFixed(2)) : 0;
  const totalAmount = Number((subtotal + taxAmount).toFixed(2));
  const initialPaymentStatus =
    data.paymentMethod === 'UPI_QR' && data.upiTransactionReference ? 'Submitted' : 'Pending';

  const created = await prisma.$transaction(async (tx) => {
    const availRows = await tx.roomAvailability.findMany({
      where: { roomCategoryId: room.id, date: { in: stayDates } },
    });

    let bookingMode = 'booking_request';
    if (availRows.length > 0) {
      bookingMode = 'live_inventory';
      // Sort deterministically by date/id to avoid deadlocks across overlapping multi-night stays
      const orderedRows = [...availRows].sort((a, b) => String(a.id).localeCompare(String(b.id)));
      for (const row of orderedRows) {
        const remaining = row.totalRooms - row.blockedRooms - row.reservedRooms;
        if (row.isBlocked || remaining < data.numberOfRooms) {
          throw conflict(`Insufficient room availability for ${data.roomCategory} on ${row.date.toISOString().slice(0, 10)}.`);
        }
        if (typeof tx.$executeRaw === 'function') {
          // Atomic conditional increment prevents overbooking under concurrent READ COMMITTED txns
          const affected = await tx.$executeRaw`
            UPDATE room_availability
            SET reserved_rooms = reserved_rooms + ${data.numberOfRooms}
            WHERE id = ${row.id}::uuid
              AND is_blocked = false
              AND (total_rooms - blocked_rooms - reserved_rooms) >= ${data.numberOfRooms}
          `;
          if (Number(affected) === 0) {
            throw conflict(`Insufficient room availability for ${data.roomCategory} on ${row.date.toISOString().slice(0, 10)}.`);
          }
        } else {
          await tx.roomAvailability.update({
            where: { id: row.id },
            data: { reservedRooms: { increment: data.numberOfRooms } },
          });
        }
      }
    }

    const booking = await tx.roomBooking.create({
      data: {
        bookingReference: generateBookingReference(),
        userProfileId,
        authUserId,
        roomCategoryId: room.id,
        customerName: data.customerName,
        email: data.email,
        phone: data.phone,
        numberOfRooms: data.numberOfRooms,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights: data.nights,
        adults: data.adults,
        children: data.children,
        specialRequests: data.specialRequests,
        pricePerNight: pricePerNight !== null ? pricePerNight.toFixed(2) : null,
        isSamplePricing: !hasLivePrice,
        taxRate: taxRate.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paymentMethod: data.paymentMethod,
        paymentStatus: initialPaymentStatus,
        upiTransactionReference: data.upiTransactionReference,
        bookingStatus: 'Pending',
        bookingMode,
        idempotencyKey: data.idempotencyKey || null,
        guests: data.guests?.length ? { create: data.guests } : undefined,
        statusHistory: {
          create: {
            eventType: 'created',
            previousStatus: null,
            newStatus: 'Pending',
            newPaymentStatus: initialPaymentStatus,
            changedByAuthUserId: authUserId,
            changedByRole: user.role === 'admin' ? 'admin' : 'customer',
            note:
              bookingMode === 'booking_request'
                ? 'Booking request submitted (Pending Confirmation — live inventory not yet configured).'
                : 'Booking request submitted against live inventory (Pending Confirmation).',
          },
        },
      },
      include: { roomCategory: true },
    });

    return booking;
  });

  await dispatchNotification({
    type: 'room_booking_received',
    recipient: created.email,
    subject: `Room Booking Request ${created.bookingReference} Received — THE UTOPIA RESORT`,
    dedupKey: `rb-created:${created.bookingReference}`,
    payload: {
      bookingReference: created.bookingReference,
      roomCategory: data.roomCategory,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      status: 'Pending',
      note: 'Pending Confirmation by our reservations desk.',
    },
  });

  return { booking: mapRoomBooking(created), duplicate: false };
};

export const listCustomerBookings = async ({ userId, query }) => {
  const prisma = getPrisma();
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const where = { authUserId: userId };
  const [items, total] = await Promise.all([
    prisma.roomBooking.findMany({
      where,
      include: { roomCategory: true },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.roomBooking.count({ where }),
  ]);
  return { data: items.map(mapRoomBooking), pagination: buildPaginationMeta({ page, limit, total }) };
};

export const getBookingDetails = async ({ id, user }) => {
  const prisma = getPrisma();
  const booking = await prisma.roomBooking.findUnique({
    where: { id },
    include: {
      roomCategory: true,
      guests: { orderBy: { createdAt: 'asc' } },
      statusHistory: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!booking) throw notFound('Room booking not found.');

  const authUserId = user.authUserId || user.id;
  if (user.role !== 'admin' && booking.authUserId !== authUserId) {
    throw forbidden('Not authorized to access this room booking.');
  }

  return {
    booking: mapRoomBooking(booking),
    guests: booking.guests,
    history: booking.statusHistory.map((h) => ({
      ...h,
      _id: h.id,
      previousStatus: fromPrismaBookingStatus(h.previousStatus),
      newStatus: fromPrismaBookingStatus(h.newStatus),
    })),
  };
};

export const cancelCustomerBooking = async ({ id, user, reason = 'Cancelled by guest' }) => {
  const prisma = getPrisma();
  const existing = await prisma.roomBooking.findUnique({ where: { id }, include: { roomCategory: true } });
  if (!existing) throw notFound('Room booking not found.');
  const authUserId = user.authUserId || user.id;
  if (user.role !== 'admin' && existing.authUserId !== authUserId) {
    throw forbidden('Not authorized to cancel this room booking.');
  }
  if (!['Pending', 'Confirmed'].includes(existing.bookingStatus)) {
    throw badRequest(`Cannot cancel a booking in "${fromPrismaBookingStatus(existing.bookingStatus)}" status.`);
  }

  const stayDates = enumerateStayDates(
    existing.checkIn.toISOString().slice(0, 10),
    existing.checkOut.toISOString().slice(0, 10)
  ).map((d) => new Date(`${d}T00:00:00.000Z`));

  const updated = await prisma.$transaction(async (tx) => {
    if (existing.bookingMode === 'live_inventory') {
      await tx.roomAvailability.updateMany({
        where: {
          roomCategoryId: existing.roomCategoryId,
          date: { in: stayDates },
          reservedRooms: { gte: existing.numberOfRooms },
        },
        data: { reservedRooms: { decrement: existing.numberOfRooms } },
      });
    }
    return tx.roomBooking.update({
      where: { id },
      data: {
        bookingStatus: 'Cancelled',
        cancellationReason: String(reason).slice(0, 300),
        cancelledAt: new Date(),
        statusHistory: {
          create: {
            eventType: 'cancelled',
            previousStatus: existing.bookingStatus,
            newStatus: 'Cancelled',
            changedByAuthUserId: authUserId,
            changedByRole: user.role === 'admin' ? 'admin' : 'customer',
            note: String(reason).slice(0, 500),
          },
        },
      },
      include: { roomCategory: true },
    });
  });

  await dispatchNotification({
    type: 'room_booking_status',
    recipient: updated.email,
    subject: `Room Booking ${updated.bookingReference} Cancelled — THE UTOPIA RESORT`,
    dedupKey: `rb-status:${updated.id}:Cancelled`,
    payload: {
      bookingReference: updated.bookingReference,
      roomCategory: updated.roomCategory?.name || '',
      status: 'Cancelled',
      reason,
    },
  });

  return mapRoomBooking(updated);
};

const buildAdminWhere = (query = {}) => {
  const where = {};
  if (query.bookingStatus && query.bookingStatus !== 'All' && ROOM_BOOKING_STATUSES.includes(query.bookingStatus)) {
    where.bookingStatus = toPrismaBookingStatus(query.bookingStatus);
  }
  if (query.paymentStatus && query.paymentStatus !== 'All' && ROOM_PAYMENT_STATUSES.includes(query.paymentStatus)) {
    where.paymentStatus = query.paymentStatus;
  }
  if (query.roomCategory && query.roomCategory !== 'All') {
    where.roomCategory = { name: String(query.roomCategory).trim() };
  }
  if (query.checkInFrom && isValidIsoDate(String(query.checkInFrom))) {
    where.checkIn = { ...(where.checkIn || {}), gte: new Date(`${query.checkInFrom}T00:00:00.000Z`) };
  }
  if (query.checkInTo && isValidIsoDate(String(query.checkInTo))) {
    where.checkIn = { ...(where.checkIn || {}), lte: new Date(`${query.checkInTo}T00:00:00.000Z`) };
  }
  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim();
    where.OR = [
      { bookingReference: { contains: q, mode: 'insensitive' } },
      { customerName: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
    ];
  }
  return where;
};

export const listAdminBookings = async (query = {}) => {
  const prisma = getPrisma();
  const where = buildAdminWhere(query);
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 25, maxLimit: 100 });
  const [items, total] = await Promise.all([
    prisma.roomBooking.findMany({
      where,
      include: { roomCategory: true },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.roomBooking.count({ where }),
  ]);
  return { data: items.map(mapRoomBooking), pagination: buildPaginationMeta({ page, limit, total }) };
};

export const updateAdminBookingStatus = async ({ id, nextStatus, adminNotes, user }) => {
  if (!ROOM_BOOKING_STATUSES.includes(nextStatus)) {
    throw badRequest(`Invalid booking status: ${nextStatus}`);
  }
  const prisma = getPrisma();
  const existing = await prisma.roomBooking.findUnique({ where: { id }, include: { roomCategory: true } });
  if (!existing) throw notFound('Room booking not found.');

  if (!isBookingTransitionAllowed(existing.bookingStatus, nextStatus)) {
    throw badRequest(
      `Cannot transition booking from "${fromPrismaBookingStatus(existing.bookingStatus)}" to "${nextStatus}".`
    );
  }

  const nextEnum = toPrismaBookingStatus(nextStatus);
  // Guard against double-releasing inventory on idempotent Cancelled→Cancelled or Rejected→Rejected transitions
  const alreadyReleased = ['Rejected', 'Cancelled'].includes(existing.bookingStatus);
  const shouldRelease =
    !alreadyReleased &&
    ['Rejected', 'Cancelled'].includes(nextEnum) &&
    existing.bookingMode === 'live_inventory';
  const stayDates = enumerateStayDates(
    existing.checkIn.toISOString().slice(0, 10),
    existing.checkOut.toISOString().slice(0, 10)
  ).map((d) => new Date(`${d}T00:00:00.000Z`));

  const updated = await prisma.$transaction(async (tx) => {
    if (shouldRelease) {
      await tx.roomAvailability.updateMany({
        where: {
          roomCategoryId: existing.roomCategoryId,
          date: { in: stayDates },
          reservedRooms: { gte: existing.numberOfRooms },
        },
        data: { reservedRooms: { decrement: existing.numberOfRooms } },
      });
    }
    return tx.roomBooking.update({
      where: { id },
      data: {
        bookingStatus: nextEnum,
        ...(adminNotes !== undefined ? { adminNotes: String(adminNotes).trim().slice(0, 1000) } : {}),
        ...(nextEnum === 'Cancelled' ? { cancelledAt: new Date() } : {}),
        statusHistory: {
          create: {
            eventType: nextEnum === 'Cancelled' ? 'cancelled' : 'status_change',
            previousStatus: existing.bookingStatus,
            newStatus: nextEnum,
            changedByAuthUserId: user.authUserId || user.id || null,
            changedByRole: 'admin',
            note: adminNotes || `Status updated to ${nextStatus}.`,
          },
        },
      },
      include: { roomCategory: true },
    });
  });

  if (['Confirmed', 'Rejected', 'Cancelled'].includes(nextStatus)) {
    await dispatchNotification({
      type: 'room_booking_status',
      recipient: updated.email,
      subject: `Room Booking ${updated.bookingReference} ${nextStatus} — THE UTOPIA RESORT`,
      dedupKey: `rb-status:${updated.id}:${nextStatus}`,
      payload: {
        bookingReference: updated.bookingReference,
        roomCategory: updated.roomCategory?.name || '',
        status: nextStatus,
        adminNotes: updated.adminNotes,
      },
    });
  }

  return mapRoomBooking(updated);
};

export const updateAdminBookingPayment = async ({ id, paymentStatus, note, user }) => {
  const prisma = getPrisma();
  const existing = await prisma.roomBooking.findUnique({ where: { id }, include: { roomCategory: true } });
  if (!existing) throw notFound('Room booking not found.');

  const updated = await prisma.roomBooking.update({
    where: { id },
    data: {
      paymentStatus,
      statusHistory: {
        create: {
          eventType: 'payment_update',
          previousPaymentStatus: existing.paymentStatus,
          newPaymentStatus: paymentStatus,
          changedByAuthUserId: user.authUserId || user.id || null,
          changedByRole: 'admin',
          note: note || `Payment marked ${paymentStatus}.`,
        },
      },
    },
    include: { roomCategory: true },
  });

  await dispatchNotification({
    type: 'room_booking_payment',
    recipient: updated.email,
    subject: `Payment ${paymentStatus} for Booking ${updated.bookingReference} — THE UTOPIA RESORT`,
    dedupKey: `rb-pay:${updated.id}:${paymentStatus}:${existing.paymentStatus}`,
    payload: { bookingReference: updated.bookingReference, paymentStatus, note },
  });

  return mapRoomBooking(updated);
};

export const addAdminBookingNote = async ({ id, note, user }) => {
  const cleanNote = String(note || '').trim().slice(0, 1000);
  if (!cleanNote) throw badRequest('Note text is required.');
  const prisma = getPrisma();
  const existing = await prisma.roomBooking.findUnique({ where: { id } });
  if (!existing) throw notFound('Room booking not found.');

  const updated = await prisma.roomBooking.update({
    where: { id },
    data: {
      adminNotes: cleanNote,
      statusHistory: {
        create: {
          eventType: 'note_added',
          changedByAuthUserId: user.authUserId || user.id || null,
          changedByRole: 'admin',
          note: cleanNote,
        },
      },
    },
    include: { roomCategory: true },
  });
  return mapRoomBooking(updated);
};

export const getRoomBookingStats = async () => {
  const prisma = getPrisma();
  const today = new Date(`${getTodayIsoDate()}T00:00:00.000Z`);
  const nextWeek = new Date(today.getTime() + 7 * 86400000);

  const [
    totalBookings,
    pendingBookings,
    confirmedBookings,
    checkedInBookings,
    cancelledBookings,
    upcomingCheckIns,
    upcomingCheckOuts,
    verifiedAgg,
    pendingPayAgg,
  ] = await Promise.all([
    prisma.roomBooking.count(),
    prisma.roomBooking.count({ where: { bookingStatus: 'Pending' } }),
    prisma.roomBooking.count({ where: { bookingStatus: 'Confirmed' } }),
    prisma.roomBooking.count({ where: { bookingStatus: 'CheckedIn' } }),
    prisma.roomBooking.count({ where: { bookingStatus: 'Cancelled' } }),
    prisma.roomBooking.count({
      where: { bookingStatus: { in: ['Confirmed', 'Pending'] }, checkIn: { gte: today, lte: nextWeek } },
    }),
    prisma.roomBooking.count({
      where: { bookingStatus: { in: ['Confirmed', 'CheckedIn'] }, checkOut: { gte: today, lte: nextWeek } },
    }),
    prisma.roomBooking.aggregate({
      where: { paymentStatus: 'Verified', bookingStatus: { notIn: ['Cancelled', 'Rejected'] } },
      _sum: { totalAmount: true },
    }),
    prisma.roomBooking.aggregate({
      where: { paymentStatus: { in: ['Pending', 'Submitted'] }, bookingStatus: { notIn: ['Cancelled', 'Rejected'] } },
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
  ]);

  return {
    totalBookings,
    pendingBookings,
    confirmedBookings,
    checkedInBookings,
    cancelledBookings,
    upcomingCheckIns,
    upcomingCheckOuts,
    bookingRevenue: Number(toNum(verifiedAgg._sum.totalAmount).toFixed(2)),
    pendingPaymentsCount: pendingPayAgg._count._all || 0,
    pendingPaymentsAmount: Number(toNum(pendingPayAgg._sum.totalAmount).toFixed(2)),
  };
};

export const exportBookingsCsv = async (query = {}) => {
  const prisma = getPrisma();
  const where = buildAdminWhere(query);
  const rows = await prisma.roomBooking.findMany({
    where,
    include: { roomCategory: true },
    orderBy: { createdAt: 'desc' },
    take: 5000,
  });
  const mapped = rows.map(mapRoomBooking);
  return toCsv(mapped, [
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
  ]);
};
