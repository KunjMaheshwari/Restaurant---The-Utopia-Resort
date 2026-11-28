import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const StayInquiries = () => {
  const { authHeaders } = useAdminAuth();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchInquiries = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${url}/api/accommodation/inquiries`, { headers: authHeaders });
      if (res.data?.success && Array.isArray(res.data.data)) setInquiries(res.data.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load stay inquiries.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchInquiries();
  }, [fetchInquiries]);

  const updateStatus = async (id, status) => {
    try {
      const res = await axios.patch(
        `${url}/api/accommodation/inquiries/${id}/status`,
        { status },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Stay inquiry updated to ${status}.`);
        await fetchInquiries();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update status.');
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Accommodation Desk</span>
          <h1>Room Stay Inquiries ({inquiries.length})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchInquiries}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading stay inquiries...</div>
        ) : inquiries.length === 0 ? (
          <div className="admin-empty">No room stay inquiries yet.</div>
        ) : (
          <table className="list-table">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Room Category</th>
                <th>Stay Dates</th>
                <th>Notes</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {inquiries.map((item) => (
                <tr key={item._id}>
                  <td>
                    <strong>{item.guestName}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {item.phone} · {item.email}
                    </div>
                  </td>
                  <td>{item.roomCategory}</td>
                  <td>
                    {item.checkIn} → {item.checkOut}
                  </td>
                  <td>{item.specialRequests || '—'}</td>
                  <td>
                    <select
                      className="admin-select"
                      value={item.status}
                      onChange={(e) => updateStatus(item._id, e.target.value)}
                    >
                      <option value="pending">Pending</option>
                      <option value="contacted">Contacted</option>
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

export default StayInquiries;
