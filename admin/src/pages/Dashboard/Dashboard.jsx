import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Clock, IndianRupee, RefreshCw, ShoppingBag, TrendingUp } from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './Dashboard.css';

const Dashboard = () => {
  const { authHeaders } = useAdminAuth();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${url}/api/order/analytics`, { headers: authHeaders });
      if (res.data?.success) {
        setMetrics(res.data.data);
      } else {
        toast.error(res.data?.message || 'Unable to load dashboard metrics.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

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
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchMetrics}>
          <RefreshCw size={15} /> Refresh Metrics
        </button>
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
              <span className="metric-card__label">Total Sales</span>
              <strong className="metric-card__value">
                {currency}
                {Number(metrics.totalSales || 0).toLocaleString('en-IN')}
              </strong>
            </div>
          </div>

          <div className="dashboard-panels">
            <section className="admin-card dashboard-panel">
              <h2>Recent Orders</h2>
              {(metrics.recentOrders || []).length === 0 ? (
                <p className="dashboard-muted">No orders recorded yet.</p>
              ) : (
                <div className="dashboard-table-wrap">
                  <table className="dashboard-table">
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
                          <td>#{String(order._id).slice(-6).toUpperCase()}</td>
                          <td>
                            {`${order.address?.firstName || ''} ${order.address?.lastName || ''}`.trim() ||
                              'Guest'}
                          </td>
                          <td>{(order.items || []).length}</td>
                          <td>
                            {currency}
                            {order.amount}
                          </td>
                          <td>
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
        </>
      )}
    </div>
  );
};

export default Dashboard;
