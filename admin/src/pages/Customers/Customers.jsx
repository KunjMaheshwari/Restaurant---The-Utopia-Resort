import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Eye, RefreshCw, Search, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { currency, url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const Customers = () => {
  const { authHeaders, adminUser } = useAdminAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (search.trim()) params.search = search.trim();
      const res = await axios.get(`${url}/api/admin/customers`, { headers: authHeaders, params });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setUsers(res.data.data);
      } else {
        setUsers([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load customer directory.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const toggleStatus = async (user) => {
    const nextActive = !(user.isActive !== false);
    try {
      const res = await axios.patch(
        `${url}/api/admin/customers/${user._id}/status`,
        { isActive: nextActive },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success(res.data.message || 'Account status updated.');
        await fetchUsers();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to update account status.');
    }
  };

  const openCustomerDetail = async (userId) => {
    try {
      setLoadingDetail(true);
      const res = await axios.get(`${url}/api/admin/customers/${userId}`, { headers: authHeaders });
      if (res.data?.success && res.data.data) {
        setSelectedDetail(res.data.data);
      } else {
        toast.error('Unable to load customer details.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to load customer details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">Guest Directory</span>
          <h1>Registered Customers ({users.length})</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={fetchUsers}>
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
            placeholder="Search customer by name, email, or phone..."
          />
        </div>
      </div>

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading customers...</div>
        ) : users.length === 0 ? (
          <div className="admin-empty">No customers matching this search.</div>
        ) : (
          <table className="list-table list-table--responsive">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Orders / Spend</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = adminUser?.id === u._id || adminUser?.email === u.email;
                const active = u.isActive !== false;
                return (
                  <tr key={u._id}>
                    <td data-label="Name"><strong>{u.name}</strong></td>
                    <td data-label="Email">{u.email}</td>
                    <td data-label="Role">
                      <span
                        className={`admin-badge ${
                          u.role === 'admin' ? 'admin-badge--info' : 'admin-badge--success'
                        }`}
                      >
                        {u.role || 'customer'}
                      </span>
                    </td>
                    <td data-label="Orders / Spend">
                      {u.orderCount || 0} · {currency}{Number(u.totalSpent || 0).toLocaleString('en-IN')}
                    </td>
                    <td data-label="Status">
                      <button
                        type="button"
                        disabled={isSelf}
                        className={`admin-badge ${
                          active ? 'admin-badge--success' : 'admin-badge--danger'
                        } avail-toggle`}
                        onClick={() => toggleStatus(u)}
                        aria-label={`Toggle status for ${u.email}`}
                      >
                        {active ? 'Active' : 'Suspended'}
                      </button>
                    </td>
                    <td data-label="Joined">{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                    <td data-label="Actions" data-stack="true">
                      <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        disabled={loadingDetail}
                        onClick={() => openCustomerDetail(u._id)}
                        aria-label={`View activity for ${u.email}`}
                      >
                        <Eye size={14} /> Activity
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {selectedDetail && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal" style={{ maxWidth: '600px' }}>
            <div className="edit-modal__head">
              <h2>{selectedDetail.user?.name || 'Customer Profile'}</h2>
              <button
                type="button"
                className="edit-modal__close"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close customer details"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem', marginTop: '0.75rem' }}>
              <div>
                <strong>Email:</strong> {selectedDetail.user?.email} ·{' '}
                <strong>Verified:</strong> {selectedDetail.user?.emailVerified ? 'Yes' : 'No'} ·{' '}
                <strong>Phone:</strong> {selectedDetail.user?.phone || '—'}
              </div>
              <div>
                <strong>Total Orders ({(selectedDetail.orders || []).length}):</strong>{' '}
                {currency}
                {(selectedDetail.orders || [])
                  .filter((o) => o.status !== 'Cancelled')
                  .reduce((acc, o) => acc + Number(o.amount || 0), 0)
                  .toLocaleString('en-IN')}{' '}
                spent
              </div>
              {(selectedDetail.orders || []).length > 0 && (
                <ul style={{ margin: '0 0 0 1.1rem' }}>
                  {selectedDetail.orders.slice(0, 5).map((ord) => (
                    <li key={ord._id}>
                      Order #{String(ord._id).slice(-6).toUpperCase()} — {currency}
                      {ord.amount} ({ord.status} · {ord.paymentMethod})
                    </li>
                  ))}
                </ul>
              )}
              <div>
                <strong>Reservations:</strong> {(selectedDetail.reservations || []).length} ·{' '}
                <strong>Stay Inquiries:</strong> {(selectedDetail.stayInquiries || []).length} ·{' '}
                <strong>Event Inquiries:</strong> {(selectedDetail.eventInquiries || []).length}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Customers;
