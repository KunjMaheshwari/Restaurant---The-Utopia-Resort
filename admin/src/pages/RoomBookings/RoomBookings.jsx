import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  BedDouble,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  IndianRupee,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const ROOM_CATEGORIES = [
  'All',
  'Suite Room',
  'Premier Room',
  'Cottage Family Room',
  'Deluxe Room',
  'Interconnected Room',
];

const BOOKING_STATUSES = [
  'Pending',
  'Confirmed',
  'Rejected',
  'Cancelled',
  'Checked In',
  'Checked Out',
  'Completed',
];

const PAYMENT_STATUSES = ['Pending', 'Submitted', 'Verified', 'Rejected', 'Refunded'];

const STATUS_BADGE = {
  Pending: 'admin-badge--warning',
  Confirmed: 'admin-badge--success',
  'Checked In': 'admin-badge--info',
  'Checked Out': 'admin-badge--info',
  Completed: 'admin-badge--success',
  Rejected: 'admin-badge--danger',
  Cancelled: 'admin-badge--danger',
};

const PAYMENT_BADGE = {
  Pending: 'admin-badge--warning',
  Submitted: 'admin-badge--info',
  Verified: 'admin-badge--success',
  Rejected: 'admin-badge--danger',
  Refunded: 'admin-badge--info',
};

const RoomBookings = () => {
  const { authHeaders } = useAdminAuth();
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roomFilter, setRoomFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [checkInFrom, setCheckInFrom] = useState('');
  const [checkInTo, setCheckInTo] = useState('');
  const [page, setPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const params = { page, limit: 20 };
      if (search.trim()) params.search = search.trim();
      if (roomFilter !== 'All') params.roomCategory = roomFilter;
      if (statusFilter !== 'All') params.bookingStatus = statusFilter;
      if (paymentFilter !== 'All') params.paymentStatus = paymentFilter;
      if (checkInFrom) params.checkInFrom = checkInFrom;
      if (checkInTo) params.checkInTo = checkInTo;

      const [listRes, statsRes] = await Promise.all([
        axios.get(`${url}/api/room-bookings/admin/all`, { headers: authHeaders, params }),
        axios.get(`${url}/api/room-bookings/admin/stats`, { headers: authHeaders }).catch(() => ({ data: { success: false } })),
      ]);
      if (listRes.data?.success) {
        setBookings(listRes.data.data || []);
        if (listRes.data.pagination) setPagination(listRes.data.pagination);
      } else {
        setBookings([]);
      }
      if (statsRes.data?.success) {
        setStats(statsRes.data.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load room bookings.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, page, search, roomFilter, statusFilter, paymentFilter, checkInFrom, checkInTo]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openDetail = async (id) => {
    try {
      setLoadingDetail(true);
      const res = await axios.get(`${url}/api/room-bookings/${id}`, { headers: authHeaders });
      if (res.data?.success && res.data.data) {
        setDetail(res.data.data);
        setNoteInput(res.data.data.booking?.adminNotes || '');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load booking details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleStatusUpdate = async (id, bookingStatus) => {
    setBusyId(id);
    try {
      const res = await axios.patch(
        `${url}/api/room-bookings/${id}/status`,
        { bookingStatus, adminNotes: detail?.booking?._id === id ? noteInput : undefined },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Booking marked ${bookingStatus}.`);
        await fetchAll();
        if (detail?.booking?._id === id) await openDetail(id);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePaymentUpdate = async (id, paymentStatus) => {
    let note = '';
    if (paymentStatus === 'Rejected') {
      note = window.prompt('Enter payment rejection reason (min 3 chars):') || '';
      if (note.trim().length < 3) {
        toast.error('Rejection reason is required.');
        return;
      }
    }
    setBusyId(id);
    try {
      const res = await axios.patch(
        `${url}/api/room-bookings/${id}/payment`,
        { paymentStatus, note: note.trim() },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Payment status marked ${paymentStatus}.`);
        await fetchAll();
        if (detail?.booking?._id === id) await openDetail(id);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Payment update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNote = async () => {
    if (!detail?.booking?._id || !noteInput.trim()) return;
    setBusyId(detail.booking._id);
    try {
      const res = await axios.post(
        `${url}/api/room-bookings/${detail.booking._id}/notes`,
        { note: noteInput.trim() },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success('Internal note saved.');
        await openDetail(detail.booking._id);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to save note.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (roomFilter !== 'All') params.roomCategory = roomFilter;
      if (statusFilter !== 'All') params.bookingStatus = statusFilter;
      if (paymentFilter !== 'All') params.paymentStatus = paymentFilter;
      if (checkInFrom) params.checkInFrom = checkInFrom;
      if (checkInTo) params.checkInTo = checkInTo;

      const res = await axios.get(`${url}/api/room-bookings/admin/export`, {
        headers: authHeaders,
        params,
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'utopia-room-bookings.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success('Room bookings CSV exported.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'CSV export failed.');
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Accommodations</span>
          <h1>Room Bookings ({pagination.total})</h1>
        </div>
        <div className="dashboard-filter-bar">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={handleExportCsv}>
            <Download size={15} /> Export CSV
          </button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchAll}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {stats && (
        <div className="metrics-grid" style={{ marginBottom: '1.25rem' }}>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><BedDouble size={20} /></div>
            <span className="metric-card__label">Total Bookings</span>
            <strong className="metric-card__value">{stats.totalBookings}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--warn"><Clock size={20} /></div>
            <span className="metric-card__label">Pending Confirmation</span>
            <strong className="metric-card__value">{stats.pendingBookings}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--ok"><CheckCircle2 size={20} /></div>
            <span className="metric-card__label">Confirmed</span>
            <strong className="metric-card__value">{stats.confirmedBookings}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><CalendarCheck size={20} /></div>
            <span className="metric-card__label">Upcoming Check-Ins (7d)</span>
            <strong className="metric-card__value">{stats.upcomingCheckIns}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><CalendarClock size={20} /></div>
            <span className="metric-card__label">Upcoming Check-Outs (7d)</span>
            <strong className="metric-card__value">{stats.upcomingCheckOuts}</strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon"><XCircle size={20} /></div>
            <span className="metric-card__label">Cancelled</span>
            <strong className="metric-card__value">{stats.cancelledBookings}</strong>
          </div>
          <div className="admin-card metric-card metric-card--highlight">
            <div className="metric-card__icon"><IndianRupee size={20} /></div>
            <span className="metric-card__label">Verified Booking Revenue</span>
            <strong className="metric-card__value">
              {currency}
              {Number(stats.bookingRevenue || 0).toLocaleString('en-IN')}
            </strong>
          </div>
          <div className="admin-card metric-card">
            <div className="metric-card__icon metric-card__icon--warn"><Clock size={20} /></div>
            <span className="metric-card__label">Pending Payments</span>
            <strong className="metric-card__value">{stats.pendingPaymentsCount}</strong>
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
            placeholder="Search reference, customer, or email..."
          />
        </div>
        <select
          className="admin-select"
          value={roomFilter}
          onChange={(e) => {
            setPage(1);
            setRoomFilter(e.target.value);
          }}
          aria-label="Filter by room category"
        >
          {ROOM_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c === 'All' ? 'All Rooms' : c}</option>
          ))}
        </select>
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          aria-label="Filter by booking status"
        >
          <option value="All">All Booking Statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          className="admin-select"
          value={paymentFilter}
          onChange={(e) => {
            setPage(1);
            setPaymentFilter(e.target.value);
          }}
          aria-label="Filter by payment status"
        >
          <option value="All">All Payment Statuses</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          className="admin-select"
          value={checkInFrom}
          onChange={(e) => {
            setPage(1);
            setCheckInFrom(e.target.value);
          }}
          aria-label="Check-in from date"
        />
        <input
          type="date"
          className="admin-select"
          value={checkInTo}
          onChange={(e) => {
            setPage(1);
            setCheckInTo(e.target.value);
          }}
          aria-label="Check-in to date"
        />
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading room bookings...</div>
        ) : bookings.length === 0 ? (
          <div className="admin-empty">No room bookings match these filters.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Room &amp; Dates</th>
                <th>Booking Status</th>
                <th>Payment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b._id}>
                  <td data-label="Reference">
                    <strong>{b.bookingReference}</strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {b.bookingMode === 'booking_request' ? 'Booking Request' : 'Live Inventory'}
                    </div>
                  </td>
                  <td data-label="Customer">
                    <strong>{b.customerName}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {b.email} · {b.phone}
                    </div>
                  </td>
                  <td data-label="Room & Dates">
                    <div>
                      <strong>{b.roomCategory}</strong> ({b.numberOfRooms} rm)
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {b.checkIn} → {b.checkOut} ({b.nights}n) · {b.adults}A/{b.children || 0}C
                    </div>
                  </td>
                  <td data-label="Booking Status">
                    <span className={`admin-badge ${STATUS_BADGE[b.bookingStatus] || 'admin-badge--warning'}`}>
                      {b.bookingStatus}
                    </span>
                  </td>
                  <td data-label="Payment">
                    <span className={`admin-badge ${PAYMENT_BADGE[b.paymentStatus] || 'admin-badge--warning'}`}>
                      {b.paymentStatus}
                    </span>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {b.isSamplePricing ? 'Tariff TBD' : `${currency}${Number(b.totalAmount || 0).toFixed(2)}`}
                    </div>
                  </td>
                  <td data-label="Actions" data-stack="true">
                    <div className="list-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        disabled={loadingDetail}
                        onClick={() => openDetail(b._id)}
                      >
                        <Eye size={14} /> View
                      </button>
                      {b.bookingStatus === 'Pending' && (
                        <>
                          <button
                            type="button"
                            className="admin-btn admin-btn--primary"
                            disabled={busyId === b._id}
                            onClick={() => handleStatusUpdate(b._id, 'Confirmed')}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger"
                            disabled={busyId === b._id}
                            onClick={() => handleStatusUpdate(b._id, 'Rejected')}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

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

      {detail && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal" style={{ maxWidth: '680px', maxHeight: '90dvh', overflowY: 'auto' }}>
            <div className="edit-modal__head">
              <h2>Booking {detail.booking.bookingReference}</h2>
              <button
                type="button"
                className="edit-modal__close"
                onClick={() => setDetail(null)}
                aria-label="Close booking details"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.75rem', fontSize: '0.9rem' }}>
              <div>
                <strong>Customer:</strong> {detail.booking.customerName} ({detail.booking.email} · {detail.booking.phone})
              </div>
              <div>
                <strong>Room:</strong> {detail.booking.roomCategory} · {detail.booking.numberOfRooms} room(s) ·{' '}
                {detail.booking.checkIn} → {detail.booking.checkOut} ({detail.booking.nights} nights)
              </div>
              <div>
                <strong>Guests:</strong> {detail.booking.adults} adult(s), {detail.booking.children || 0} child(ren)
                {detail.guests?.length > 0 && (
                  <ul style={{ margin: '0.35rem 0 0 1.2rem' }}>
                    {detail.guests.map((g) => (
                      <li key={g._id}>
                        {g.fullName} ({g.guestType}{g.age !== null ? `, age ${g.age}` : ''})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <strong>Pricing:</strong>{' '}
                {detail.booking.isSamplePricing
                  ? 'Sample / unconfigured live tariff (confirm tariff with guest)'
                  : `${currency}${Number(detail.booking.totalAmount || 0).toFixed(2)} (tax: ${currency}${Number(detail.booking.taxAmount || 0).toFixed(2)})`}
              </div>
              <div>
                <strong>Special Requests:</strong> {detail.booking.specialRequests || '—'}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                <div>
                  <label htmlFor="rb-status-sel"><strong>Update Booking Status</strong></label>
                  <select
                    id="rb-status-sel"
                    className="admin-select"
                    style={{ width: '100%', marginTop: '0.3rem' }}
                    value={detail.booking.bookingStatus}
                    disabled={busyId === detail.booking._id}
                    onChange={(e) => handleStatusUpdate(detail.booking._id, e.target.value)}
                  >
                    {BOOKING_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rb-pay-sel"><strong>Update Payment Status</strong></label>
                  <select
                    id="rb-pay-sel"
                    className="admin-select"
                    style={{ width: '100%', marginTop: '0.3rem' }}
                    value={detail.booking.paymentStatus}
                    disabled={busyId === detail.booking._id}
                    onChange={(e) => handlePaymentUpdate(detail.booking._id, e.target.value)}
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="rb-admin-note"><strong>Internal Admin Notes</strong></label>
                <textarea
                  id="rb-admin-note"
                  rows={2}
                  style={{ width: '100%', marginTop: '0.3rem', padding: '0.6rem', borderRadius: '6px' }}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add internal notes (visible only to admins)..."
                />
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary"
                  style={{ marginTop: '0.4rem' }}
                  disabled={busyId === detail.booking._id}
                  onClick={handleSaveNote}
                >
                  Save Note
                </button>
              </div>

              <div>
                <strong>Activity History ({detail.history?.length || 0})</strong>
                <ul style={{ margin: '0.35rem 0 0 1.2rem', fontSize: '0.84rem' }}>
                  {(detail.history || []).map((h) => (
                    <li key={h._id} style={{ marginBottom: '0.25rem' }}>
                      <strong>{h.eventType}</strong>
                      {h.newStatus ? ` → ${h.newStatus}` : ''}
                      {h.newPaymentStatus ? ` (payment: ${h.newPaymentStatus})` : ''} — {h.note}{' '}
                      <span style={{ color: 'var(--text-muted)' }}>
                        ({new Date(h.createdAt).toLocaleString('en-IN')})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomBookings;
