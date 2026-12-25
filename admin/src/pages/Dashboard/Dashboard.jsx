import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Clock,
  IndianRupee,
  Mail,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './Dashboard.css';

const Dashboard = () => {
  const { authHeaders } = useAdminAuth();
  const [metrics, setMetrics] = useState(null);
  const [unified, setUnified] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [orderRes, unifiedRes] = await Promise.all([
        axios.get(`${url}/api/order/analytics`, { headers: authHeaders, params }),
        axios
          .get(`${url}/api/admin/dashboard`, { headers: authHeaders, params })
          .catch(() => ({ data: { success: false } })),
      ]);

      if (orderRes.data?.success) {
        setMetrics(orderRes.data.data);
      } else {
        toast.error(orderRes.data?.message || 'Unable to load dashboard metrics.');
      }

      if (unifiedRes.data?.success) {
        setUnified(unifiedRes.data.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, startDate, endDate]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  return (
    <div className="admin-dashboard">
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Live Operations</span>
          <h1>Restaurant Dashboard</h1>
        </div>
        <div className="dashboard-filter-bar">
          <input
            type="date"
            className="admin-select"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Dashboard start date"
          />
          <input
            type="date"
            className="admin-select"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Dashboard end date"
          />
          {(startDate || endDate) && (
            <button
              type="button"
              className="admin-btn admin-btn--secondary"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
            >
              Clear Dates
            </button>
          )}
          <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchMetrics}>
            <RefreshCw size={15} /> Refresh Metrics
          </button>
        </div>
      </div>

      {loading && !metrics ? (
        <div className="admin-card admin-empty">Loading live operational metrics...</div>
      ) : !metrics ? (
        <div className="admin-card admin-empty">No analytics data available.</div>
      ) : (
        <>
          <div className="metrics-grid">
            <div className="admin-card metric-card">
              <div className="metric-card__icon"><ShoppingBag size={20} /></div>
              <span className="metric-card__label">Total Orders</span>
              <strong className="metric-card__value">{metrics.totalOrders}</strong>
            </div>
            <div className="admin-card metric-card">
              <div className="metric-card__icon"><TrendingUp size={20} /></div>
              <span className="metric-card__label">Today&apos;s Orders</span>
              <strong className="metric-card__value">{metrics.todaysOrders}</strong>
            </div>
            <div className="admin-card metric-card">
              <div className="metric-card__icon metric-card__icon--warn"><Clock size={20} /></div>
              <span className="metric-card__label">Pending Orders</span>
              <strong className="metric-card__value">{metrics.pendingOrders}</strong>
            </div>
            <div className="admin-card metric-card">
              <div className="metric-card__icon metric-card__icon--ok"><CheckCircle2 size={20} /></div>
              <span className="metric-card__label">Completed</span>
              <strong className="metric-card__value">{metrics.completedOrders}</strong>
            </div>
            <div className="admin-card metric-card metric-card--highlight">
              <div className="metric-card__icon"><IndianRupee size={20} /></div>
              <span className="metric-card__label">Collected Food Revenue</span>
              <strong className="metric-card__value">
                {currency}
                {Number(metrics.totalCollectedRevenue ?? metrics.paidRevenue ?? 0).toLocaleString('en-IN')}
              </strong>
            </div>
          </div>

          {unified && (
            <div className="metrics-grid" style={{ marginTop: '1rem' }}>
              <div className="admin-card metric-card">
                <div className="metric-card__icon"><BedDouble size={20} /></div>
                <span className="metric-card__label">Room Bookings</span>
                <strong className="metric-card__value">{unified.roomBookings?.totalBookings ?? 0}</strong>
              </div>
              <div className="admin-card metric-card">
                <div className="metric-card__icon metric-card__icon--warn"><Clock size={20} /></div>
                <span className="metric-card__label">Pending Bookings</span>
                <strong className="metric-card__value">{unified.roomBookings?.pendingBookings ?? 0}</strong>
              </div>
              <div className="admin-card metric-card">
                <div className="metric-card__icon metric-card__icon--ok"><IndianRupee size={20} /></div>
                <span className="metric-card__label">Verified Booking Revenue</span>
                <strong className="metric-card__value">
                  {currency}
                  {Number(unified.roomBookings?.bookingRevenue ?? 0).toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="admin-card metric-card">
                <div className="metric-card__icon"><Users size={20} /></div>
                <span className="metric-card__label">Customers</span>
                <strong className="metric-card__value">{unified.customers?.total ?? 0}</strong>
              </div>
              <div className="admin-card metric-card">
                <div className="metric-card__icon"><CalendarDays size={20} /></div>
                <span className="metric-card__label">Table Reservations</span>
                <strong className="metric-card__value">{unified.reservations?.total ?? 0}</strong>
              </div>
              <div className="admin-card metric-card">
                <div className="metric-card__icon"><Sparkles size={20} /></div>
                <span className="metric-card__label">Wedding Inquiries</span>
                <strong className="metric-card__value">{unified.events?.total ?? 0}</strong>
              </div>
              <div className="admin-card metric-card">
                <div className="metric-card__icon"><Mail size={20} /></div>
                <span className="metric-card__label">Contact Messages</span>
                <strong className="metric-card__value">{unified.contacts?.total ?? 0}</strong>
              </div>
            </div>
          )}

          <div className="dashboard-panels">
            <section className="admin-card dashboard-panel">
              <h2>Recent Orders</h2>
              {(metrics.recentOrders || []).length === 0 ? (
                <p className="dashboard-muted">No orders recorded yet.</p>
              ) : (
                <div className="dashboard-table-wrap">
                  <table className="list-table list-table--responsive">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metrics.recentOrders.map((order) => (
                        <tr key={order._id}>
                          <td data-label="Order ID">#{String(order._id).slice(-6).toUpperCase()}</td>
                          <td data-label="Customer">
                            {`${order.address?.firstName || ''} ${order.address?.lastName || ''}`.trim() ||
                              'Guest'}
                          </td>
                          <td data-label="Items">{(order.items || []).length}</td>
                          <td data-label="Total">
                            {currency}
                            {order.amount}
                          </td>
                          <td data-label="Status">
                            <span
                              className={`admin-badge ${
                                order.status === 'Delivered'
                                  ? 'admin-badge--success'
                                  : order.status === 'Cancelled'
                                  ? 'admin-badge--danger'
                                  : 'admin-badge--warning'
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="admin-card dashboard-panel">
              <h2>Popular Dishes</h2>
              {(metrics.popularItems || []).length === 0 ? (
                <p className="dashboard-muted">Popular dishes will appear as orders are placed.</p>
              ) : (
                <ul className="popular-list">
                  {metrics.popularItems.map((item) => (
                    <li key={item.name} className="popular-list__row">
                      <div>
                        <strong>{item.name}</strong>
                        <span>{item.quantity} ordered</span>
                      </div>
                      <span className="popular-list__rev">
                        {currency}
                        {Number(item.revenue || 0).toLocaleString('en-IN')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {unified && (unified.recentActivity || []).length > 0 && (
            <section className="admin-card dashboard-panel" style={{ marginTop: '1.25rem' }}>
              <h2>Recent Resort &amp; Restaurant Activity</h2>
              <ul className="popular-list">
                {unified.recentActivity.slice(0, 8).map((act) => (
                  <li key={`${act.type}-${act.id}`} className="popular-list__row">
                    <div>
                      <strong>{act.title}</strong>
                      <span>{act.subtitle}</span>
                    </div>
                    <span className="admin-badge admin-badge--info">{act.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default Dashboard;
