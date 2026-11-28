import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { url } from '../../assets/assets';
import { useAdminAuth } from '../../context/AdminAuthContext';

const Customers = () => {
  const { authHeaders } = useAdminAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${url}/api/admin/customers`, { headers: authHeaders });
      if (res.data?.success && Array.isArray(res.data.data)) setUsers(res.data.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load customer directory.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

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

      <div className="admin-card list-table-wrap">
        {loading ? (
          <div className="admin-empty">Loading customers...</div>
        ) : users.length === 0 ? (
          <div className="admin-empty">No registered customers yet.</div>
        ) : (
          <table className="list-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td>
                    <span
                      className={`admin-badge ${
                        u.role === 'admin' ? 'admin-badge--info' : 'admin-badge--success'
                      }`}
                    >
                      {u.role || 'customer'}
                    </span>
                  </td>
                  <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Customers;
