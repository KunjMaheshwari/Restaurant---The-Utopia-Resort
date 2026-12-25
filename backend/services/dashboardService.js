import orderModel from '../models/orderModel.js';
import reservationModel from '../models/reservationModel.js';
import eventInquiryModel from '../models/eventInquiryModel.js';
import stayInquiryModel from '../models/stayInquiryModel.js';
import contactModel from '../models/contactModel.js';
import userModel from '../models/userModel.js';
import { getRoomBookingStats } from '../src/modules/roomBookings/roomBooking.service.js';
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
    orderFacetResult,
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
    roomBookingStats,
  ] = await Promise.all([
    // Single MongoDB $facet aggregation avoids loading all orders into Node.js memory
    orderModel.aggregate([
      { $match: orderDateMatch },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                todaysOrders: {
                  $sum: { $cond: [{ $gte: ['$date', startOfToday] }, 1, 0] },
                },
                nonCancelledCount: {
                  $sum: { $cond: [{ $ne: ['$status', 'Cancelled'] }, 1, 0] },
                },
                processing: {
                  $sum: { $cond: [{ $eq: ['$status', 'Food Processing'] }, 1, 0] },
                },
                outForDelivery: {
                  $sum: { $cond: [{ $eq: ['$status', 'Out for delivery'] }, 1, 0] },
                },
                delivered: {
                  $sum: { $cond: [{ $eq: ['$status', 'Delivered'] }, 1, 0] },
                },
                cancelled: {
                  $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] },
                },
                totalSales: {
                  $sum: { $cond: [{ $ne: ['$status', 'Cancelled'] }, '$amount', 0] },
                },
                paidRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          {
                            $or: [
                              { $eq: ['$payment', true] },
                              { $in: ['$paymentStatus', ['paid', 'verified']] },
                            ],
                          },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                upiRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $eq: ['$paymentMethod', 'UPI_QR'] },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                stripeRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $eq: ['$paymentMethod', 'Stripe'] },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                codRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $eq: ['$paymentMethod', 'COD'] },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                codCollectedRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $eq: ['$paymentMethod', 'COD'] },
                          {
                            $or: [
                              { $eq: ['$payment', true] },
                              { $in: ['$paymentStatus', ['paid', 'verified', 'Verified']] },
                            ],
                          },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                verifiedUpiRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $eq: ['$paymentMethod', 'UPI_QR'] },
                          {
                            $or: [
                              { $eq: ['$payment', true] },
                              { $in: ['$paymentStatus', ['verified', 'Verified', 'paid']] },
                            ],
                          },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                pendingUpiPayments: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $eq: ['$paymentMethod', 'UPI_QR'] },
                          { $in: ['$paymentStatus', ['pending', 'submitted', 'Pending', 'Submitted']] },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
                todaysRevenue: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Cancelled'] },
                          { $gte: ['$date', startOfToday] },
                        ],
                      },
                      '$amount',
                      0,
                    ],
                  },
                },
              },
            },
          ],
          popularItems: [
            { $unwind: { path: '$items', preserveNullAndEmptyArrays: false } },
            { $match: { 'items.name': { $exists: true, $ne: '' } } },
            {
              $group: {
                _id: '$items.name',
                quantity: { $sum: { $ifNull: ['$items.quantity', 1] } },
                revenue: {
                  $sum: {
                    $multiply: [
                      { $ifNull: ['$items.price', 0] },
                      { $ifNull: ['$items.quantity', 1] },
                    ],
                  },
                },
              },
            },
            { $sort: { quantity: -1 } },
            { $limit: 5 },
            { $project: { _id: 0, name: '$_id', quantity: 1, revenue: 1 } },
          ],
        },
      },
    ]),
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
    getRoomBookingStats().catch(() => ({
      totalBookings: 0,
      pendingBookings: 0,
      confirmedBookings: 0,
      checkedInBookings: 0,
      cancelledBookings: 0,
      upcomingCheckIns: 0,
      upcomingCheckOuts: 0,
      bookingRevenue: 0,
      pendingPaymentsCount: 0,
      pendingPaymentsAmount: 0,
    })),
  ]);

  const facet = orderFacetResult[0] || { summary: [], popularItems: [] };
  const summary = facet.summary[0] || {
    totalOrders: 0,
    todaysOrders: 0,
    nonCancelledCount: 0,
    processing: 0,
    outForDelivery: 0,
    delivered: 0,
    cancelled: 0,
    totalSales: 0,
    paidRevenue: 0,
    upiRevenue: 0,
    stripeRevenue: 0,
    codRevenue: 0,
    todaysRevenue: 0,
  };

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
      totalSales: Number((summary.totalSales || 0).toFixed(2)),
      paidRevenue: Number((summary.paidRevenue || 0).toFixed(2)),
      totalCollectedRevenue: Number((summary.paidRevenue || 0).toFixed(2)),
      codRevenue: Number((summary.codRevenue || 0).toFixed(2)),
      codCollectedRevenue: Number((summary.codCollectedRevenue || 0).toFixed(2)),
      upiRevenue: Number((summary.upiRevenue || 0).toFixed(2)),
      verifiedUpiRevenue: Number((summary.verifiedUpiRevenue || 0).toFixed(2)),
      pendingUpiPayments: Number((summary.pendingUpiPayments || 0).toFixed(2)),
      stripeRevenue: Number((summary.stripeRevenue || 0).toFixed(2)),
      todaysRevenue: Number((summary.todaysRevenue || 0).toFixed(2)),
      averageOrderValue:
        summary.nonCancelledCount > 0
          ? Number((summary.totalSales / summary.nonCancelledCount).toFixed(2))
          : 0,
    },
    roomBookings: roomBookingStats,
    orders: {
      total: summary.totalOrders,
      today: summary.todaysOrders,
      processing: summary.processing,
      outForDelivery: summary.outForDelivery,
      delivered: summary.delivered,
      cancelled: summary.cancelled,
      popularItems: facet.popularItems,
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
