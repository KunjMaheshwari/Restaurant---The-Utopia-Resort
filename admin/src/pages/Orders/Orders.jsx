import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './Orders.css';

const STATUS_OPTIONS = ['Food Processing', 'Out for delivery', 'Delivered', 'Cancelled'];

const Orders = () => {
  const { authHeaders } = useAdminAuth();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [page, setPage] = useState(1);
  const [pendingChange, setPendingChange] = useState(null);

  const fetchAllOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = { page, limit: 15 };
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = startDate;

      const response = await axios.get(`${url}/api/order/list`, {
        headers: authHeaders,
        params,
      });
      if (response.data?.success && Array.isArray(response.data.data)) {
        setOrders(response.data.data);
        if (response.data.pagination) setPagination(response.data.pagination);
      } else {
        setOrders([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load orders.');
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [authHeaders, page, statusFilter, search, startDate]);

  useEffect(() => {
    fetchAllOrders();
  }, [fetchAllOrders]);

  const confirmStatusUpdate = async () => {
    if (!pendingChange) return;
    try {
      const response = await axios.post(
        `${url}/api/order/status`,
        { orderId: pendingChange.orderId, status: pendingChange.status },
        { headers: authHeaders }
      );
      if (response.data?.success) {
        toast.success(`Order updated to "${pendingChange.status}".`);
        setPendingChange(null);
        await fetchAllOrders();
      } else {
        toast.error(response.data?.message || 'Status update failed.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Status update failed.');
    }
  };

  return (
    <div className="admin-orders-page">
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Fulfillment</span>
          <h1>Order Management ({pagination.total})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchAllOrders}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search customer, phone, or dish..."
          />
        </div>

        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          aria-label="Filter orders by status"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <input
          type="date"
          className="admin-select"
          value={startDate}
          onChange={(e) => {
            setPage(1);
            setStartDate(e.target.value);
          }}
          aria-label="Filter from date"
        />
      </div>

      {isLoading ? (
        <div className="admin-card admin-empty">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="admin-card admin-empty">No matching orders found.</div>
      ) : (
        <div className="orders-cards">
          {orders.map((order) => (
            <div key={order._id} className="admin-card order-admin-card">
              <div className="order-admin-card__head">
                <div>
                  <strong>Order #{String(order._id).slice(-8).toUpperCase()}</strong>
                  <span className="order-admin-date">
                    {order.date ? new Date(order.date).toLocaleString('en-IN') : '—'}
                  </span>
                </div>
                <div className="order-admin-badges">
                  <span
                    className={`admin-badge ${
                      order.payment ? 'admin-badge--success' : 'admin-badge--warning'
                    }`}
                  >
                    {order.payment ? 'Paid' : order.paymentMethod || 'COD Pending'}
                  </span>
                  <strong className="order-admin-amount">
                    {currency}
                    {order.amount}
                  </strong>
                </div>
              </div>

              <div className="order-admin-card__body">
                <div>
                  <p className="order-admin-items">
                    {(order.items || [])
                      .map((item) => `${item.name} × ${item.quantity}`)
                      .join(', ')}
                  </p>
                  <p className="order-admin-customer">
                    {`${order.address?.firstName || ''} ${order.address?.lastName || ''}`.trim()} ·{' '}
                    {order.address?.phone || 'No phone'}
                  </p>
                  <p className="order-admin-address">
                    {[
                      order.address?.street,
                      order.address?.city,
                      order.address?.state,
                      order.address?.zipcode,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>

                <div className="order-admin-status-wrap">
                  <label htmlFor={`status-${order._id}`}>Status</label>
                  <select
                    id={`status-${order._id}`}
                    className="admin-select"
                    value={order.status}
                    onChange={(e) =>
                      setPendingChange({ orderId: order._id, status: e.target.value })
                    }
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="admin-pagination">
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="admin-btn admin-btn--secondary"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}

      {pendingChange && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal">
            <h2>Confirm Status Update</h2>
            <p style={{ margin: '0.75rem 0 1.5rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Change order #{String(pendingChange.orderId).slice(-8).toUpperCase()} status to{' '}
              <strong>{pendingChange.status}</strong>?
            </p>
            <div className="edit-modal__actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setPendingChange(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                onClick={confirmStatusUpdate}
              >
                Confirm Update
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Orders;
