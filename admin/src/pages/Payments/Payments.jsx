import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, RefreshCw, Search, XCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const STATUS_BADGE = {
  pending: 'admin-badge--warning',
  submitted: 'admin-badge--info',
  verified: 'admin-badge--success',
  rejected: 'admin-badge--danger',
};

const Payments = () => {
  const { authHeaders } = useAdminAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('submitted');
  const [search, setSearch] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      const params = { paymentStatus: statusFilter };
      if (search.trim()) params.search = search.trim();
      const res = await axios.get(`${url}/api/order/upi/pending`, {
        headers: authHeaders,
        params,
      });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setOrders(res.data.data);
      } else {
        setOrders([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load UPI payments.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, statusFilter, search]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleVerify = async (orderId) => {
    setBusyId(orderId);
    try {
      const res = await axios.patch(
        `${url}/api/order/${orderId}/upi/verify`,
        {},
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success('UPI payment verified.');
        await fetchPayments();
      } else {
        toast.error(res.data?.message || 'Verification failed.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      toast.error('Please enter a clear rejection reason (at least 3 characters).');
      return;
    }
    setBusyId(rejectTarget._id);
    try {
      const res = await axios.patch(
        `${url}/api/order/${rejectTarget._id}/upi/reject`,
        { reason: rejectReason.trim() },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success('UPI payment rejected.');
        setRejectTarget(null);
        setRejectReason('');
        await fetchPayments();
      } else {
        toast.error(res.data?.message || 'Rejection failed.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Rejection failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Direct UPI QR Reconciliation</span>
          <h1>UPI Payment Verification ({orders.length})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchPayments}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="admin-toolbar">
        <div className="admin-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search UTR, guest name, or email..."
          />
        </div>
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter UPI payment status"
        >
          <option value="submitted">Awaiting Verification (Submitted)</option>
          <option value="pending">Pending UTR</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="all">All UPI Orders</option>
        </select>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading UPI payments...</div>
        ) : orders.length === 0 ? (
          <div className="admin-empty">No UPI orders matching this filter.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Submitted UTR</th>
                <th>Payment Status</th>
                <th>Audit / Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order._id}>
                  <td data-label="Order">
                    <div>
                      <strong>#{String(order._id).slice(-8).toUpperCase()}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {order.status}
                      </div>
                    </div>
                  </td>
                  <td data-label="Customer">
                    <div>
                      <strong>
                        {`${order.address?.firstName || ''} ${order.address?.lastName || ''}`.trim() || 'Guest'}
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {order.address?.email} · {order.address?.phone}
                      </div>
                    </div>
                  </td>
                  <td data-label="Amount">
                    <strong>
                      {currency}
                      {Number(order.amount || 0).toFixed(2)}
                    </strong>
                  </td>
                  <td data-label="Submitted UTR">
                    <div>
                      <code>{order.upiTransactionReference || '—'}</code>
                      {order.paymentSubmittedAt && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {new Date(order.paymentSubmittedAt).toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                  </td>
                  <td data-label="Payment Status">
                    <div>
                      <span className={`admin-badge ${STATUS_BADGE[order.paymentStatus] || 'admin-badge--warning'}`}>
                        {order.paymentStatus}
                      </span>
                      {order.paymentRejectionReason && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--status-danger)', marginTop: '0.25rem' }}>
                          {order.paymentRejectionReason}
                        </div>
                      )}
                    </div>
                  </td>
                  <td data-label="Audit / Actions" data-stack="true">
                    {order.paymentStatus === 'submitted' && order.status !== 'Cancelled' ? (
                      <div className="list-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--primary"
                          disabled={busyId === order._id}
                          onClick={() => handleVerify(order._id)}
                        >
                          <CheckCircle2 size={14} /> Verify
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--danger"
                          disabled={busyId === order._id}
                          onClick={() => {
                            setRejectTarget(order);
                            setRejectReason('');
                          }}
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {order.paymentVerifiedByEmail ? `By ${order.paymentVerifiedByEmail}` : '—'}
                        {order.paymentVerifiedAt && (
                          <div>{new Date(order.paymentVerifiedAt).toLocaleString('en-IN')}</div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {rejectTarget && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <form className="admin-modal" onSubmit={handleRejectSubmit}>
            <h2>Reject UPI Payment</h2>
            <p style={{ margin: '0.5rem 0 1rem', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Order #{String(rejectTarget._id).slice(-8).toUpperCase()} · UTR{' '}
              <code>{rejectTarget.upiTransactionReference}</code>
            </p>
            <div className="add-field">
              <label htmlFor="upi-reject-reason">Rejection Reason *</label>
              <textarea
                id="upi-reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., UTR not matched in bank statement or amount mismatch"
                required
              />
            </div>
            <div className="edit-modal__actions">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="admin-btn admin-btn--danger" disabled={busyId === rejectTarget._id}>
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Payments;
