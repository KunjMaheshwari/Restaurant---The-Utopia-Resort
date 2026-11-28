import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const Reservations = () => {
  const { authHeaders } = useAdminAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchReservations = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${url}/api/reservations`, { headers: authHeaders });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load reservation inquiries.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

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

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading inquiries...</div>
        ) : items.length === 0 ? (
          <div className="admin-empty">No table reservation inquiries yet.</div>
        ) : (
          <table className="list-table">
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
                  <td><strong>{r.name}</strong></td>
                  <td>
                    <div>{r.phone}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.email}</div>
                  </td>
                  <td>{r.date} · {r.time}</td>
                  <td>{r.guests}</td>
                  <td>{r.specialRequests || '—'}</td>
                  <td>
                    <select
                      className="admin-select"
                      value={r.status}
                      onChange={(e) => updateStatus(r._id, e.target.value)}
                      aria-label={`Reservation status for ${r.name}`}
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="cancelled">Cancelled</option>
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
