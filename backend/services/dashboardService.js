import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import contactModel from '../models/contactModel.js';
import userModel from '../models/userModel.js';
import { parseDateRangeFilter } from '../utils/validators.js';

const mapCounts = (rows, keys) => {
  const result = {};
  for (const key of keys) result[key] = 0;
  let total = 0;
  for (const row of rows) {
    const count = Number(row.count || 0);
    total += count;
    if (row._id in result) {
      result[row._id] = count;
    }
  }
  return { total, ...result };
};

export const buildDashboardMetrics = async ({ startDate, endDate } = {}) => {
  const dateRange = parseDateRangeFilter(startDate, endDate);
  const orderDateMatch = dateRange ? { date: dateRange } : {};
  const createdAtMatch = dateRange ? { createdAt: dateRange } : {};

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    orders,
    reservationGroups,
    eventGroups,
    stayGroups,
    stayRoomGroups,
    contactGroups,
    totalCustomers,
    activeCustomers,
    newCustomersInPeriod,
    recentOrders,
    recentReservations,
    recentStays,
    recentEvents,
    recentContacts,
  ] = await Promise.all([
    orderModel
      .find(orderDateMatch)
      .select('amount status date payment paymentStatus paymentMethod items')
      .lean(),
    reservationModel.aggregate([
      { $match: createdAtMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    eventInquiryModel.aggregate([
      { $match: createdAtMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    stayInquiryModel.aggregate([
      { $match: createdAtMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    stayInquiryModel.aggregate([
      { $match: createdAtMatch },
      { $group: { _id: '$roomCategory', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    contactModel.aggregate([
      { $match: createdAtMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    userModel.countDocuments({ role: 'customer' }),
    userModel.countDocuments({ role: 'customer', isActive: { $ne: false } }),
    userModel.countDocuments({ role: 'customer', ...createdAtMatch }),
    orderModel.find(orderDateMatch).sort({ date: -1, createdAt: -1 }).limit(5).lean(),
    reservationModel.find(createdAtMatch).sort({ createdAt: -1 }).limit(5).lean(),
    stayInquiryModel.find(createdAtMatch).sort({ createdAt: -1 }).limit(5).lean(),
    eventInquiryModel.find(createdAtMatch).sort({ createdAt: -1 }).limit(5).lean(),
    contactModel.find(createdAtMatch).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  let totalSales = 0;
  let paidRevenue = 0;
  let codRevenue = 0;
  let stripeRevenue = 0;
  let todaysRevenue = 0;
  let todaysOrders = 0;
  let nonCancelledCount = 0;
  const orderStatuses = {
    processing: 0,
    outForDelivery: 0,
    delivered: 0,
    cancelled: 0,
  };
  const itemCounts = new Map();

  for (const order of orders) {
    const amount = Number(order.amount || 0);
    const isToday = order.date && new Date(order.date) >= startOfToday;
    if (isToday) todaysOrders += 1;

    if (order.status === 'Cancelled') {
      orderStatuses.cancelled += 1;
    } else {
      nonCancelledCount += 1;
      totalSales += amount;
      if (isToday) todaysRevenue += amount;
      if (order.payment || order.paymentStatus === 'paid') paidRevenue += amount;
      if (order.paymentMethod === 'Stripe') stripeRevenue += amount;
      else codRevenue += amount;

      if (order.status === 'Food Processing') orderStatuses.processing += 1;
      else if (order.status === 'Out for delivery') orderStatuses.outForDelivery += 1;
      else if (order.status === 'Delivered') orderStatuses.delivered += 1;
    }

    for (const item of order.items || []) {
      if (!item?.name) continue;
      const prev = itemCounts.get(item.name) || { name: item.name, quantity: 0, revenue: 0 };
      prev.quantity += Number(item.quantity || 1);
      prev.revenue += Number(item.price || 0) * Number(item.quantity || 1);
      itemCounts.set(item.name, prev);
    }
  }

  const popularItems = Array.from(itemCounts.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const recentActivity = [
    ...recentOrders.map((o) => ({
      type: 'order',
      id: o._id,
      title: `Order #${String(o._id).slice(-6).toUpperCase()} — ₹${o.amount}`,
      subtitle: `${o.address?.firstName || 'Guest'} (${o.paymentMethod})`,
      status: o.status,
      timestamp: o.date || o.createdAt,
    })),
    ...recentReservations.map((r) => ({
      type: 'reservation',
      id: r._id,
      title: `Table for ${r.guests} — ${r.name}`,
      subtitle: `${r.date} at ${r.time}`,
      status: r.status,
      timestamp: r.createdAt,
    })),
    ...recentStays.map((s) => ({
      type: 'stay_inquiry',
      id: s._id,
      title: `${s.roomCategory} Inquiry — ${s.guestName}`,
      subtitle: `${s.checkIn} to ${s.checkOut}`,
      status: s.status,
      timestamp: s.createdAt,
    })),
    ...recentEvents.map((e) => ({
      type: 'event_inquiry',
      id: e._id,
      title: `${e.eventType} — ${e.name}`,
      subtitle: `${e.eventDate} (${e.guestCount} guests)`,
      status: e.status,
      timestamp: e.createdAt,
    })),
    ...recentContacts.map((c) => ({
      type: 'contact',
      id: c._id,
      title: `${c.subject} — ${c.name}`,
      subtitle: c.email,
      status: c.status,
      timestamp: c.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, 15);

  return {
    filter: {
      startDate: startDate || null,
      endDate: endDate || null,
    },
    revenue: {
      totalSales: Number(totalSales.toFixed(2)),
      paidRevenue: Number(paidRevenue.toFixed(2)),
      codRevenue: Number(codRevenue.toFixed(2)),
      stripeRevenue: Number(stripeRevenue.toFixed(2)),
      todaysRevenue: Number(todaysRevenue.toFixed(2)),
      averageOrderValue:
        nonCancelledCount > 0 ? Number((totalSales / nonCancelledCount).toFixed(2)) : 0,
    },
    orders: {
      total: orders.length,
      today: todaysOrders,
      ...orderStatuses,
      popularItems,
    },
    reservations: mapCounts(reservationGroups, [
      'pending',
      'confirmed',
      'rejected',
      'cancelled',
      'completed',
    ]),
    events: mapCounts(eventGroups, ['new', 'contacted', 'confirmed', 'archived']),
    stayInquiries: {
      ...mapCounts(stayGroups, ['pending', 'contacted', 'confirmed', 'cancelled']),
      byRoomCategory: stayRoomGroups.map((r) => ({ category: r._id, count: r.count })),
    },
    contacts: mapCounts(contactGroups, ['new', 'in_progress', 'resolved', 'spam']),
    customers: {
      total: totalCustomers,
      active: activeCustomers,
      newInPeriod: newCustomersInPeriod,
    },
    recentActivity,
  };
};
