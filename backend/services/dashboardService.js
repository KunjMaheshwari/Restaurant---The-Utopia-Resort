import { getPrisma } from '../config/prisma.js';
import { getRoomBookingStats } from '../src/modules/roomBookings/roomBooking.service.js';
import { toNum } from '../utils/prismaMappers.js';
import { parseDateRangeFilter } from '../utils/validators.js';

export const buildDashboardMetrics = async ({ startDate, endDate } = {}) => {
  const prisma = getPrisma();
  const dateRange = parseDateRangeFilter(startDate, endDate);
  const createdWhere = dateRange
    ? {
        createdAt: {
          ...(dateRange.$gte ? { gte: dateRange.$gte } : {}),
          ...(dateRange.$lte ? { lte: dateRange.$lte } : {}),
        },
      }
    : {};

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    orders,
    recentOrders,
    recentReservations,
    recentBookings,
    recentEvents,
    recentContacts,
    totalCustomers,
    activeCustomers,
    resCount,
    evtCount,
    conCount,
    roomBookingStats,
  ] = await Promise.all([
    prisma.foodOrder.findMany({ where: createdWhere, include: { items: true } }),
    prisma.foodOrder.findMany({ where: createdWhere, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.tableReservation.findMany({ where: createdWhere, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.roomBooking.findMany({ where: createdWhere, include: { roomCategory: true }, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.eventInquiry.findMany({ where: createdWhere, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.contactInquiry.findMany({ where: createdWhere, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.userProfile.count(),
    prisma.userProfile.count({ where: { isActive: true } }),
    prisma.tableReservation.count({ where: createdWhere }),
    prisma.eventInquiry.count({ where: createdWhere }),
    prisma.contactInquiry.count({ where: createdWhere }),
    getRoomBookingStats(),
  ]);

  let totalSales = 0;
  let codCollectedRevenue = 0;
  let codSales = 0;
  let verifiedUpiRevenue = 0;
  let pendingUpiPayments = 0;
  let todaysRevenue = 0;
  let todaysOrders = 0;
  let processing = 0;
  let outForDelivery = 0;
  let delivered = 0;
  let cancelled = 0;
  let nonCancelled = 0;
  const itemCounts = new Map();

  for (const o of orders) {
    const amt = toNum(o.grandTotal);
    if (o.createdAt >= startOfToday) todaysOrders += 1;
    if (o.orderStatus === 'Cancelled') {
      cancelled += 1;
      continue;
    }
    nonCancelled += 1;
    totalSales += amt;
    if (o.createdAt >= startOfToday) todaysRevenue += amt;
    if (o.orderStatus === 'Delivered') delivered += 1;
    else if (o.orderStatus === 'OutForDelivery') outForDelivery += 1;
    else processing += 1;

    if (o.paymentMethod === 'UPI_QR') {
      if (o.paymentStatus === 'Verified') verifiedUpiRevenue += amt;
      else if (['Pending', 'Submitted'].includes(o.paymentStatus)) pendingUpiPayments += amt;
    } else if (o.paymentMethod === 'COD') {
      codSales += amt;
      if (o.paymentStatus === 'Verified') codCollectedRevenue += amt;
    }

    for (const it of o.items || []) {
      const prev = itemCounts.get(it.itemName) || { name: it.itemName, quantity: 0, revenue: 0 };
      prev.quantity += it.quantity;
      prev.revenue += toNum(it.lineTotal);
      itemCounts.set(it.itemName, prev);
    }
  }

  const paidRevenue = Number((codCollectedRevenue + verifiedUpiRevenue).toFixed(2));
  const recentActivity = [
    ...recentOrders.map((o) => ({
      type: 'order',
      id: o.id,
      title: `${o.orderReference} — ₹${toNum(o.grandTotal)}`,
      subtitle: `${o.customerName} (${o.paymentMethod})`,
      status: o.orderStatus,
      timestamp: o.createdAt,
    })),
    ...recentBookings.map((b) => ({
      type: 'room_booking',
      id: b.id,
      title: `${b.bookingReference} — ${b.roomCategory?.name || 'Room'}`,
      subtitle: `${b.customerName} (${b.checkIn.toISOString().slice(0, 10)})`,
      status: b.bookingStatus,
      timestamp: b.createdAt,
    })),
    ...recentReservations.map((r) => ({
      type: 'reservation',
      id: r.id,
      title: `Table for ${r.guests} — ${r.name}`,
      subtitle: `${r.reservationDate.toISOString().slice(0, 10)} at ${r.timeSlot}`,
      status: r.status,
      timestamp: r.createdAt,
    })),
    ...recentEvents.map((e) => ({
      type: 'event_inquiry',
      id: e.id,
      title: `${e.eventType} — ${e.name}`,
      subtitle: `${e.eventDate.toISOString().slice(0, 10)} (${e.guestCount} guests)`,
      status: e.status,
      timestamp: e.createdAt,
    })),
    ...recentContacts.map((c) => ({
      type: 'contact',
      id: c.id,
      title: `${c.subject} — ${c.name}`,
      subtitle: c.email,
      status: c.status,
      timestamp: c.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 15);

  return {
    filter: { startDate: startDate || null, endDate: endDate || null },
    revenue: {
      totalSales: Number(totalSales.toFixed(2)),
      paidRevenue,
      totalCollectedRevenue: paidRevenue,
      codRevenue: Number(codSales.toFixed(2)),
      codCollectedRevenue: Number(codCollectedRevenue.toFixed(2)),
      upiRevenue: Number(verifiedUpiRevenue.toFixed(2)),
      verifiedUpiRevenue: Number(verifiedUpiRevenue.toFixed(2)),
      pendingUpiPayments: Number(pendingUpiPayments.toFixed(2)),
      todaysRevenue: Number(todaysRevenue.toFixed(2)),
      averageOrderValue: nonCancelled > 0 ? Number((totalSales / nonCancelled).toFixed(2)) : 0,
    },
    roomBookings: roomBookingStats,
    orders: {
      total: orders.length,
      today: todaysOrders,
      processing,
      outForDelivery,
      delivered,
      cancelled,
      popularItems: Array.from(itemCounts.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    },
    reservations: { total: resCount },
    events: { total: evtCount },
    stayInquiries: { total: roomBookingStats.totalBookings },
    contacts: { total: conCount },
    customers: { total: totalCustomers, active: activeCustomers, newInPeriod: totalCustomers },
    recentActivity,
  };
};
