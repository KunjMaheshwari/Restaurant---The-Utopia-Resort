import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const Reservations = () => {
  const { authHeaders } = useAdminAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchReservations = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await axios.get(`${url}/api/reservations`, { headers: authHeaders, params });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
      } else {
        setItems([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load reservation inquiries.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, statusFilter, search]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const updateStatus = async (id, status) => {
    try {
      const res = await axios.patch(
        `${url}/api/reservations/${id}/status`,
        { status },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Inquiry marked as ${status}.`);
        await fetchReservations();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update inquiry.');
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Hospitality Desk</span>
          <h1>Table Reservation Inquiries ({items.length})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchReservations}>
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
            placeholder="Search guest name, email, or phone..."
          />
        </div>
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter reservations by status"
        >
          <option value="All">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading inquiries...</div>
        ) : items.length === 0 ? (
          <div className="admin-empty">No table reservation inquiries matching this filter.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Contact</th>
                <th>Date &amp; Time</th>
                <th>Guests</th>
                <th>Notes</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r._id}>
                  <td data-label="Guest"><strong>{r.name}</strong></td>
                  <td data-label="Contact">
                    <div>
                      <div>{r.phone}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.email}</div>
                    </div>
                  </td>
                  <td data-label="Date & Time">{r.date} · {r.time}</td>
                  <td data-label="Guests">{r.guests}</td>
                  <td data-label="Notes">{r.specialRequests || '—'}</td>
                  <td data-label="Status" data-stack="true">
                    <select
                      className="admin-select"
                      value={r.status}
                      onChange={(e) => updateStatus(r._id, e.target.value)}
                      aria-label={`Reservation status for ${r.name}`}
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="rejected">Rejected</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="completed">Completed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Reservations;
