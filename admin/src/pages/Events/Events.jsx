import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const Events = () => {
  const { authHeaders } = useAdminAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchEvents = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await axios.get(`${url}/api/events/inquiries`, { headers: authHeaders, params });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setItems(res.data.data);
      } else {
        setItems([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load event inquiries.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, statusFilter, search]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const updateStatus = async (id, status) => {
    try {
      const res = await axios.patch(
        `${url}/api/events/inquiries/${id}/status`,
        { status },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Inquiry marked as ${status}.`);
        await fetchEvents();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update status.');
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Weddings &amp; Conferences</span>
          <h1>Wedding &amp; Event Inquiries ({items.length})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchEvents}>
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
            placeholder="Search host, email, phone, or event type..."
          />
        </div>
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter event inquiries by status"
        >
          <option value="All">All Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="confirmed">Confirmed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading event inquiries...</div>
        ) : items.length === 0 ? (
          <div className="admin-empty">No event inquiries matching this filter.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Contact</th>
                <th>Event Type &amp; Venue</th>
                <th>Preferred Date</th>
                <th>Est. Guests</th>
                <th>Requirements</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((ev) => (
                <tr key={ev._id}>
                  <td data-label="Contact">
                    <div>
                      <strong>{ev.name}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {ev.phone} · {ev.email}
                      </div>
                    </div>
                  </td>
                  <td data-label="Event Type">
                    <div>
                      <div>{ev.eventType}</div>
                      {ev.venuePreference && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {ev.venuePreference}
                        </div>
                      )}
                    </div>
                  </td>
                  <td data-label="Preferred Date">{ev.eventDate}</td>
                  <td data-label="Est. Guests">{ev.guestCount}</td>
                  <td data-label="Requirements">{ev.requirements || '—'}</td>
                  <td data-label="Status" data-stack="true">
                    <select
                      className="admin-select"
                      value={ev.status}
                      onChange={(e) => updateStatus(ev._id, e.target.value)}
                      aria-label={`Event status for ${ev.name}`}
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="archived">Archived</option>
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

export default Events;
