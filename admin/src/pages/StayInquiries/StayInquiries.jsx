import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const ROOM_CATEGORIES = [
  'All',
  'Suite Room',
  'Premier Room',
  'Cottage Family Room',
  'Deluxe Room',
  'Interconnected Room',
];

const StayInquiries = () => {
  const { authHeaders } = useAdminAuth();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [roomFilter, setRoomFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchInquiries = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (roomFilter !== 'All') params.roomCategory = roomFilter;
      if (search.trim()) params.search = search.trim();
      const res = await axios.get(`${url}/api/accommodation/inquiries`, {
        headers: authHeaders,
        params,
      });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setInquiries(res.data.data);
      } else {
        setInquiries([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load stay inquiries.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, statusFilter, roomFilter, search]);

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
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          aria-label="Filter stay inquiries by room category"
        >
          {ROOM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Room Categories' : cat}
            </option>
          ))}
        </select>
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter stay inquiries by status"
        >
          <option value="All">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="contacted">Contacted</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading stay inquiries...</div>
        ) : inquiries.length === 0 ? (
          <div className="admin-empty">No room stay inquiries matching this filter.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Room Category</th>
                <th>Stay Dates &amp; Guests</th>
                <th>Notes</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {inquiries.map((item) => (
                <tr key={item._id}>
                  <td data-label="Guest">
                    <div>
                      <strong>{item.guestName}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {item.phone} · {item.email}
                      </div>
                    </div>
                  </td>
                  <td data-label="Room Category">{item.roomCategory}</td>
                  <td data-label="Stay Dates">
                    <div>
                      <div>
                        {item.checkIn} → {item.checkOut} ({item.nights || 1}n)
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {item.adults || 2} adult(s), {item.children || 0} child(ren)
                      </div>
                    </div>
                  </td>
                  <td data-label="Notes">{item.specialRequests || '—'}</td>
                  <td data-label="Status" data-stack="true">
                    <select
                      className="admin-select"
                      value={item.status}
                      onChange={(e) => updateStatus(item._id, e.target.value)}
                      aria-label={`Stay status for ${item.guestName}`}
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
