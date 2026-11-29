import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const Contacts = () => {
  const { authHeaders } = useAdminAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await axios.get(`${url}/api/contact`, { headers: authHeaders, params });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setMessages(res.data.data);
      } else {
        setMessages([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load contact messages.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, statusFilter, search]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const updateStatus = async (id, status) => {
    try {
      const res = await axios.patch(
        `${url}/api/contact/${id}/status`,
        { status },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(`Message marked as ${status}.`);
        await fetchContacts();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update status.');
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Concierge Inbox</span>
          <h1>Contact Desk ({messages.length})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchContacts}>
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
            placeholder="Search guest, email, subject, or message..."
          />
        </div>
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter contact messages by status"
        >
          <option value="All">All Statuses</option>
          <option value="new">New</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="spam">Spam</option>
        </select>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading contact messages...</div>
        ) : messages.length === 0 ? (
          <div className="admin-empty">No contact messages matching this filter.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Subject</th>
                <th>Message</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((item) => (
                <tr key={item._id}>
                  <td data-label="Guest">
                    <div>
                      <strong>{item.name}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {item.email} {item.phone ? `· ${item.phone}` : ''}
                      </div>
                    </div>
                  </td>
                  <td data-label="Subject">{item.subject}</td>
                  <td data-label="Message">{item.message}</td>
                  <td data-label="Status" data-stack="true">
                    <select
                      className="admin-select"
                      value={item.status}
                      onChange={(e) => updateStatus(item._id, e.target.value)}
                      aria-label={`Contact status for ${item.name}`}
                    >
                      <option value="new">New</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="spam">Spam</option>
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

export default Contacts;
