import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  IndianRupee,
  RefreshCw,
  Search,
  ShoppingBag,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';
import './Orders.css';

const STATUS_OPTIONS = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  // Legacy options preserved for existing records
  'Food Processing',
  'Out for delivery',
];

const getOrderPaymentBadge = (order) => {
  const lower = String(order.paymentStatus || '').toLowerCase();
  if (order.paymentMethod === 'UPI_QR') {
    if (lower === 'verified' || order.payment) {
      return { label: 'UPI Verified', cls: 'admin-badge--success' };
    }
    if (lower === 'submitted') {
      return { label: 'UPI Submitted', cls: 'admin-badge--info' };
    }
    if (lower === 'rejected') {
      return { label: 'UPI Rejected', cls: 'admin-badge--danger' };
    }
    return { label: 'UPI Pending UTR', cls: 'admin-badge--warning' };
  }
  if (order.payment || lower === 'paid') {
    return { label: 'Paid', cls: 'admin-badge--success' };
  }
  return { label: 'COD Pending', cls: 'admin-badge--warning' };
};

const Orders = () => {
  const { authHeaders } = useAdminAuth();
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pendingChange, setPendingChange] = useState(null);
  const [detailOrder, setDetailOrder] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchAllOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = { page, limit: 15 };
      if (statusFilter !== 'All') params.status = statusFilter;
      if (methodFilter !== 'All') params.paymentMethod = methodFilter;
      if (paymentStatusFilter !== 'All') params.paymentStatus = paymentStatusFilter;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [response, statsRes] = await Promise.all([
        axios.get(`${url}/api/order/list`, { headers: authHeaders, params }),
        axios.get(`${url}/api/order/analytics`, { headers: authHeaders }).catch(() => ({ data: { success: false } })),
      ]);
      if (response.data?.success && Array.isArray(response.data.data)) {
        setOrders(response.data.data);
        if (response.data.pagination) setPagination(response.data.pagination);
      } else {
        setOrders([]);
      }
      if (statsRes.data?.success) {
        setAnalytics(statsRes.data.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load orders.');
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }, [authHeaders, page, statusFilter, methodFilter, paymentStatusFilter, search, startDate, endDate]);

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

  const handleSaveOrderNote = async () => {
    if (!detailOrder?._id || !noteInput.trim()) return;
    setBusyId(detailOrder._id);
    try {
      const res = await axios.post(
        `${url}/api/order/${detailOrder._id}/notes`,
        { note: noteInput.trim() },
        { headers: authHeaders }
      );
      if (res.data?.success && res.data.data) {
        setDetailOrder(res.data.data);
        toast.success('Internal note saved.');
        await fetchAllOrders();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save note.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyUpi = async (orderId) => {
    setBusyId(orderId);
    try {
      const res = await axios.patch(`${url}/api/order/${orderId}/upi/verify`, {}, { headers: authHeaders });
      if (res.data?.success) {
        toast.success('UPI payment verified.');
        if (detailOrder?._id === orderId) setDetailOrder(res.data.data);
        await fetchAllOrders();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectUpi = async (orderId) => {
    const reason = window.prompt('Enter rejection reason (min 3 characters):') || '';
    if (reason.trim().length < 3) {
      toast.error('Please enter a clear rejection reason.');
      return;
    }
    setBusyId(orderId);
    try {
      const res = await axios.patch(
        `${url}/api/order/${orderId}/upi/reject`,
        { reason: reason.trim() },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success('UPI payment rejected.');
        if (detailOrder?._id === orderId) setDetailOrder(res.data.data);
        await fetchAllOrders();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Rejection failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (methodFilter !== 'All') params.paymentMethod = methodFilter;
      if (paymentStatusFilter !== 'All') params.paymentStatus = paymentStatusFilter;
      if (search.trim()) params.search = search.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await axios.get(`${url}/api/order/export`, {
        headers: authHeaders,
        params,
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'utopia-food-orders.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success('Food orders CSV exported.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'CSV export failed.');
    }
  };

  return (
    <div className="admin-orders-page">
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Restaurant Fulfillment</span>
          <h1>Food Orders ({pagination.total})</h1>
        </div>
        <div className="dashboard-filter-bar">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={handleExportCsv}>
            <Download size={15} /> Export CSV
          </button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchAllOrders}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {analytics && (
        <div className="metrics-grid" style={{ marginBottom: '1.25rem' }}>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><ShoppingBag size={20} /></div>
            <span className="metric-card__label">Total Food Orders</span>
            <strong className="metric-card__value">{analytics.totalOrders}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><TrendingUp size={20} /></div>
            <span className="metric-card__label">Orders Today</span>
            <strong className="metric-card__value">{analytics.todaysOrders}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--warn"><Clock size={20} /></div>
            <span className="metric-card__label">Pending / Preparing</span>
            <strong className="metric-card__value">{analytics.pendingOrders}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--ok"><CheckCircle2 size={20} /></div>
            <span className="metric-card__label">Completed</span>
            <strong className="metric-card__value">{analytics.completedOrders}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><XCircle size={20} /></div>
            <span className="metric-card__label">Cancelled</span>
            <strong className="metric-card__value">{analytics.cancelledOrders ?? 0}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><IndianRupee size={20} /></div>
            <span className="metric-card__label">COD Collected</span>
            <strong className="metric-card__value">
              {currency}{Number(analytics.codCollectedRevenue ?? 0).toLocaleString('en-IN')}
            </strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--ok"><IndianRupee size={20} /></div>
            <span className="metric-card__label">Verified UPI Revenue</span>
            <strong className="metric-card__value">
              {currency}{Number(analytics.verifiedUpiSales ?? 0).toLocaleString('en-IN')}
            </strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--warn"><Clock size={20} /></div>
            <span className="metric-card__label">Pending UPI Payments</span>
            <strong className="metric-card__value">
              {currency}{Number(analytics.pendingUpiSales ?? 0).toLocaleString('en-IN')}
            </strong>
          </div>
          <div className="admin-card metric-card metric-card--highlight">
            <div className="metric-card__icon"><IndianRupee size={20} /></div>
            <span className="metric-card__label">Total Collected Revenue</span>
            <strong className="metric-card__value">
              {currency}{Number(analytics.totalCollectedRevenue ?? analytics.paidRevenue ?? 0).toLocaleString('en-IN')}
            </strong>
          </div>
        </div>
      )}

      <div className="admin-toolbar" style={{ flexWrap: 'wrap' }}>
        <div className="admin-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search order ref, UTR, customer, phone, or dish..."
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
          <option value="All">All Order Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>

        <select
          className="admin-select"
          value={methodFilter}
          onChange={(e) => {
            setPage(1);
            setMethodFilter(e.target.value);
          }}
          aria-label="Filter orders by payment method"
        >
          <option value="All">All Payment Methods</option>
          <option value="COD">COD</option>
          <option value="UPI_QR">UPI QR</option>
          <option value="Stripe">Stripe</option>
        </select>

        <select
          className="admin-select"
          value={paymentStatusFilter}
          onChange={(e) => {
            setPage(1);
            setPaymentStatusFilter(e.target.value);
          }}
          aria-label="Filter orders by payment status"
        >
          <option value="All">All Payment Statuses</option>
          <option value="pending">Pending</option>
          <option value="submitted">Submitted</option>
          <option value="verified">Verified</option>
          <option value="paid">Paid</option>
          <option value="rejected">Rejected</option>
          <option value="refunded">Refunded</option>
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

        <input
          type="date"
          className="admin-select"
          value={endDate}
          onChange={(e) => {
            setPage(1);
            setEndDate(e.target.value);
          }}
          aria-label="Filter to date"
        />
      </div>

      {isLoading ? (
        <div className="admin-card admin-empty">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="admin-card admin-empty">No matching orders found.</div>
      ) : (
        <div className="orders-cards">
          {orders.map((order) => {
            const payBadge = getOrderPaymentBadge(order);
            return (
              <div key={order._id} className="admin-card order-admin-card">
                <div className="order-admin-card__head">
                  <div>
                    <strong>{order.orderReference || `Order #${String(order._id).slice(-8).toUpperCase()}`}</strong>
                    <span className="order-admin-date">
                      {order.date ? new Date(order.date).toLocaleString('en-IN') : '—'}
                    </span>
                  </div>
                  <div className="order-admin-badges">
                    <span className={`admin-badge ${payBadge.cls}`}>{payBadge.label}</span>
                    <strong className="order-admin-amount">
                      {currency}{order.amount}
                    </strong>
                    <button
                      type="button"
                      className="admin-btn admin-btn--secondary"
                      onClick={() => {
                        setDetailOrder(order);
                        setNoteInput(order.adminNotes || '');
                      }}
                      aria-label={`View details for order ${order._id}`}
                    >
                      <Eye size={14} /> Details
                    </button>
                  </div>
                </div>

                <div className="order-admin-card__body">
                  <div className="order-admin-card__info">
                    <p className="order-admin-items">
                      {(order.items || []).map((item) => `${item.name} × ${item.quantity}`).join(', ')}
                    </p>
                    <p className="order-admin-customer">
                      {`${order.address?.firstName || ''} ${order.address?.lastName || ''}`.trim()} ·{' '}
                      {order.address?.phone || 'No phone'}
                    </p>
                    <p className="order-admin-address">
                      {[order.address?.street, order.address?.city, order.address?.state, order.address?.zipcode]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    {order.upiTransactionReference && (
                      <p className="order-admin-address">
                        UTR: <code>{order.upiTransactionReference}</code>
                      </p>
                    )}
                  </div>

                  <div className="order-admin-status-wrap">
                    <label htmlFor={`status-${order._id}`}>Status</label>
                    <select
                      id={`status-${order._id}`}
                      className="admin-select"
                      value={order.status}
                      onChange={(e) => setPendingChange({ orderId: order._id, status: e.target.value })}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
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
          <span>Page {pagination.page} of {pagination.totalPages}</span>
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
              <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setPendingChange(null)}>
                Cancel
              </button>
              <button type="button" className="admin-btn admin-btn--primary" onClick={confirmStatusUpdate}>
                Confirm Update
              </button>
            </div>
          </div>
        </div>
      )}

      {detailOrder && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal" style={{ maxWidth: '640px', maxHeight: '90dvh', overflowY: 'auto' }}>
            <div className="edit-modal__head">
              <h2>{detailOrder.orderReference || `Order #${String(detailOrder._id).slice(-8).toUpperCase()}`}</h2>
              <button
                type="button"
                className="edit-modal__close"
                onClick={() => setDetailOrder(null)}
                aria-label="Close order details"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.9rem', marginTop: '0.75rem' }}>
              <div>
                <strong>Customer:</strong>{' '}
                {`${detailOrder.address?.firstName || ''} ${detailOrder.address?.lastName || ''}`.trim()} (
                {detailOrder.address?.email} · {detailOrder.address?.phone})
              </div>
              <div>
                <strong>Payment:</strong> {detailOrder.paymentMethod || 'COD'} · Status:{' '}
                <strong>{detailOrder.paymentStatus || (detailOrder.payment ? 'paid' : 'pending')}</strong>
                {detailOrder.upiTransactionReference ? ` · UTR: ${detailOrder.upiTransactionReference}` : ''}
              </div>
              {detailOrder.paymentMethod === 'UPI_QR' &&
                String(detailOrder.paymentStatus || '').toLowerCase() === 'submitted' &&
                detailOrder.status !== 'Cancelled' && (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="admin-btn admin-btn--primary"
                      disabled={busyId === detailOrder._id}
                      onClick={() => handleVerifyUpi(detailOrder._id)}
                    >
                      Verify UPI Payment
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      disabled={busyId === detailOrder._id}
                      onClick={() => handleRejectUpi(detailOrder._id)}
                    >
                      Reject UPI Payment
                    </button>
                  </div>
                )}
              {detailOrder.specialInstructions && (
                <div>
                  <strong>Special Instructions:</strong> {detailOrder.specialInstructions}
                </div>
              )}
              {detailOrder.paymentRejectionReason && (
                <div style={{ color: 'var(--status-danger)' }}>
                  <strong>Rejection Reason:</strong> {detailOrder.paymentRejectionReason}
                </div>
              )}
              <div>
                <strong>Items:</strong>
                <ul style={{ margin: '0.35rem 0 0 1.1rem' }}>
                  {(detailOrder.items || []).map((it, idx) => (
                    <li key={`${detailOrder._id}-it-${idx}`}>
                      {it.name} × {it.quantity} — {currency}
                      {Number(it.price || 0) * Number(it.quantity || 1)}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <strong>Subtotal:</strong> {currency}{Number(detailOrder.subtotal || 0).toFixed(2)} ·{' '}
                <strong>Tax:</strong> {currency}{Number(detailOrder.taxAmount || 0).toFixed(2)} ·{' '}
                <strong>Delivery:</strong> {currency}{Number(detailOrder.deliveryCharge || 0).toFixed(2)} ·{' '}
                <strong>Total:</strong> {currency}{Number(detailOrder.amount || 0).toFixed(2)}
              </div>
              <div>
                <label htmlFor="ord-admin-note"><strong>Internal Admin Notes</strong></label>
                <textarea
                  id="ord-admin-note"
                  rows={2}
                  style={{ width: '100%', marginTop: '0.3rem', padding: '0.6rem', borderRadius: '6px' }}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add internal kitchen/verification notes..."
                />
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  style={{ marginTop: '0.4rem' }}
                  disabled={busyId === detailOrder._id}
                  onClick={handleSaveOrderNote}
                >
                  Save Note
                </button>
              </div>
              {(detailOrder.statusHistory || []).length > 0 && (
                <div>
                  <strong>Order History</strong>
                  <ul style={{ margin: '0.35rem 0 0 1.1rem', fontSize: '0.84rem' }}>
                    {detailOrder.statusHistory.map((h, i) => (
                      <li key={`oh-${i}`}>
                        <strong>{h.status}</strong> {h.note ? `— ${h.note}` : ''}{' '}
                        <span style={{ color: 'var(--text-muted)' }}>
                          ({new Date(h.updatedAt).toLocaleString('en-IN')})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Orders;
